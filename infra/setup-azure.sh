#!/usr/bin/env bash
# One-time setup: Azure storage static websites + passwordless GitHub OIDC
# identities for dev and prod, then GitHub environments and their variables.
#
# Prerequisites: az login (Owner or User Access Administrator on the subscription,
# plus rights to create app registrations), gh auth login (repo admin).
#
# Usage:
#   GITHUB_REPO=your-user/coverage-compass ./infra/setup-azure.sh
set -euo pipefail

: "${GITHUB_REPO:?Set GITHUB_REPO to owner/repo}"
APP_NAME="${APP_NAME:-coverage-compass}"
LOCATION="${LOCATION:-australiaeast}"
RG="${RG:-rg-${APP_NAME}}"
# Storage account names must be globally unique, 3-24 lowercase letters/digits
SUFFIX="${SUFFIX:-$(echo -n "$GITHUB_REPO" | sha256sum | cut -c1-6)}"

# GitHub's OIDC subject includes fixed numeric IDs for the owner and repo, e.g.
#   repo:owner@123/name@456:environment:dev
# so a deleted-and-recreated repo with the same name can never sign in.
# Set OIDC_SUBJECT_FORMAT=name only if your org still issues repo:owner/name:environment:dev
OIDC_SUBJECT_FORMAT="${OIDC_SUBJECT_FORMAT:-id}"
OWNER="${GITHUB_REPO%%/*}"
NAME="${GITHUB_REPO#*/}"
OWNER_ID="$(gh api "repos/${GITHUB_REPO}" --jq .owner.id)"
REPO_ID="$(gh api "repos/${GITHUB_REPO}" --jq .id)"

SUBSCRIPTION_ID="$(az account show --query id -o tsv)"
TENANT_ID="$(az account show --query tenantId -o tsv)"

echo "Subscription: $SUBSCRIPTION_ID  Region: $LOCATION  Resource group: $RG"
az group create --name "$RG" --location "$LOCATION" --only-show-errors -o none

for ENV in dev prod; do
  ACCOUNT="stcc${ENV}${SUFFIX}"
  echo "==> [$ENV] storage account $ACCOUNT"

  az storage account create \
    --name "$ACCOUNT" --resource-group "$RG" --location "$LOCATION" \
    --sku Standard_LRS --kind StorageV2 \
    --min-tls-version TLS1_2 --https-only true \
    --allow-blob-public-access false \
    --only-show-errors -o none

  # 404 document = index.html so deep links like /how-it-works load the SPA
  az storage blob service-properties update \
    --account-name "$ACCOUNT" --static-website \
    --index-document index.html --404-document index.html \
    --only-show-errors -o none

  SITE_URL="$(az storage account show --name "$ACCOUNT" --resource-group "$RG" --query primaryEndpoints.web -o tsv)"
  STORAGE_ID="$(az storage account show --name "$ACCOUNT" --resource-group "$RG" --query id -o tsv)"

  echo "==> [$ENV] deploy identity (one per environment: dev can never write to prod)"
  APP_DISPLAY="gh-${APP_NAME}-${ENV}-deploy"
  # Reuse the app registration if an earlier run created it
  APP_ID="$(az ad app list --display-name "$APP_DISPLAY" --query "[0].appId" -o tsv)"
  if [ -z "$APP_ID" ]; then
    APP_ID="$(az ad app create --display-name "$APP_DISPLAY" --query appId -o tsv)"
  else
    echo "   reusing existing app registration $APP_ID"
  fi
  SP_OBJECT_ID="$(az ad sp show --id "$APP_ID" --query id -o tsv 2>/dev/null || az ad sp create --id "$APP_ID" --query id -o tsv)"

  # Trust only workflow jobs that run in this repo's matching GitHub environment
  if [ "$OIDC_SUBJECT_FORMAT" = "name" ]; then
    SUBJECT="repo:${GITHUB_REPO}:environment:${ENV}"
  else
    SUBJECT="repo:${OWNER}@${OWNER_ID}/${NAME}@${REPO_ID}:environment:${ENV}"
  fi
  echo "   trusting GitHub subject: $SUBJECT"
  FIC="{
    \"name\": \"github-${ENV}\",
    \"issuer\": \"https://token.actions.githubusercontent.com\",
    \"subject\": \"${SUBJECT}\",
    \"audiences\": [\"api://AzureADTokenExchange\"]
  }"
  if az ad app federated-credential show --id "$APP_ID" --federated-credential-id "github-${ENV}" -o none 2>/dev/null; then
    az ad app federated-credential update --id "$APP_ID" --federated-credential-id "github-${ENV}" \
      --parameters "$FIC" --only-show-errors -o none
  else
    az ad app federated-credential create --id "$APP_ID" --parameters "$FIC" --only-show-errors -o none
  fi

  # Data-plane write access to this one storage account only
  az role assignment create \
    --assignee-object-id "$SP_OBJECT_ID" --assignee-principal-type ServicePrincipal \
    --role "Storage Blob Data Contributor" --scope "$STORAGE_ID" \
    --only-show-errors -o none || echo "   role already assigned"

  echo "==> [$ENV] GitHub environment and variables"
  gh api --method PUT "repos/${GITHUB_REPO}/environments/${ENV}" --silent
  gh variable set AZURE_CLIENT_ID       --env "$ENV" --repo "$GITHUB_REPO" --body "$APP_ID"
  gh variable set AZURE_TENANT_ID       --env "$ENV" --repo "$GITHUB_REPO" --body "$TENANT_ID"
  gh variable set AZURE_SUBSCRIPTION_ID --env "$ENV" --repo "$GITHUB_REPO" --body "$SUBSCRIPTION_ID"
  gh variable set AZURE_STORAGE_ACCOUNT --env "$ENV" --repo "$GITHUB_REPO" --body "$ACCOUNT"
  gh variable set SITE_URL              --env "$ENV" --repo "$GITHUB_REPO" --body "$SITE_URL"

  echo "   $ENV site: $SITE_URL"
done

echo "==> Prod approval gate: you as required reviewer, deployable only from protected branches"
REVIEWER_ID="$(gh api user --jq .id)"
gh api --method PUT "repos/${GITHUB_REPO}/environments/prod" --silent --input - <<JSON
{
  "reviewers": [{ "type": "User", "id": ${REVIEWER_ID} }],
  "deployment_branch_policy": { "protected_branches": true, "custom_branch_policies": false }
}
JSON

if [ "${SKIP_RULESET:-0}" = "1" ]; then
  echo "==> Skipping trunk ruleset (SKIP_RULESET=1). Apply it after your first push:"
  echo "    gh api --method POST repos/${GITHUB_REPO}/rulesets --input infra/github-ruleset.json"
else
  echo "==> Trunk ruleset on the default branch"
  gh api --method POST "repos/${GITHUB_REPO}/rulesets" --input "$(dirname "$0")/github-ruleset.json" --silent \
    || echo "   ruleset may already exist; check Settings > Rules > Rulesets"
fi

echo
echo "Done. Role assignments can take a few minutes to apply before the first deploy succeeds."
