# Coverage Compass

A static React single-page app (Vite + React Router) that estimates a family's life cover gap. It is built with trunk-based development on GitHub and deployed by GitHub Actions to Azure Blob Storage static websites: dev automatically, prod after approval.

## Run locally

```bash
nvm use                     # Node 22, from .nvmrc
npm install                 # first time only: creates package-lock.json, commit it
npx playwright install chromium
npm run dev                 # http://localhost:5173
```

The same gates CI runs, locally:

| Command                  | What it checks                                                              |
| ------------------------ | --------------------------------------------------------------------------- |
| `npm run lint`           | ESLint: JS, React, hooks and JSX accessibility rules, zero warnings allowed |
| `npm run format:check`   | Prettier formatting (`npm run format` fixes it)                             |
| `npm run test:unit`      | Vitest unit tests (`*.unit.test.js`, Node)                                  |
| `npm run test:component` | Vitest + Testing Library component tests (`*.component.test.jsx`, jsdom)    |
| `npm run test:contract`  | Playwright API tests validating the BFF against JSON Schema contracts       |
| `npm run test:a11y`      | Playwright + axe-core, WCAG 2.2 AA, desktop and mobile                      |
| `npm run check`          | All of the above in order                                                   |
| `npm run build`          | Vite production build to `dist/`                                            |

Before your first commit, run `npm run format` once so the Prettier check passes.

## Repository layout

```
.github/
  actions/setup-node-deps/  composite action: Node from .nvmrc + npm ci
  workflows/_checks.yml     all quality gates + Vite build + artifact upload
  workflows/ci.yml          PRs: runs _checks.yml, reports the "verify" check
  workflows/deploy.yml      main: runs _checks.yml, then dev -> approval -> prod
  workflows/_deploy.yml     reusable deploy job used by both environments
  dependabot.yml            weekly npm and Actions updates
tests/
  contract/                 BFF JSON Schema contracts, specs, local stub BFF
  a11y/                     axe accessibility specs
infra/
  setup-azure.sh          one-time Azure + GitHub setup
  github-ruleset.json     trunk protection rules
src/                      React app and tests
```

## Trunk-based branching

`main` is the trunk and is always releasable. There are no `develop` or `release` branches.

Work happens on short-lived branches cut from `main` (aim for under two days), for example `feat/education-inflation` or `fix/negative-input`. Open a pull request early; CI runs the tests and a production build. Once it passes and is approved, squash-merge into `main`. The ruleset enforces this: no direct pushes, linear history, one approval, and the `verify` check passing against the latest `main`.

Every merge to `main` deploys. Unfinished features are merged behind a flag (for example `if (import.meta.env.VITE_FLAG_X === 'on')`) rather than kept on long-lived branches. To roll back, revert the commit on `main`; the revert flows through the same pipeline. For an urgent rollback, open an earlier successful run of "Build and deploy" and re-run its Prod job, which redeploys that run's artifact (artifacts are kept for 30 days).

```bash
git switch -c feat/my-change
# ...commit small changes...
git push -u origin feat/my-change
gh pr create --fill
gh pr merge --squash --delete-branch   # after checks and review pass
```

## How the pipeline works

Both pull requests and merges to `main` call the same reusable workflow, `_checks.yml`, so a PR is held to exactly the gates the trunk is.

```
lint (npm ci, ESLint, Prettier)
  ├── unit tests (Vitest)
  ├── component tests (Vitest + Testing Library)
  ├── BFF contract tests (Playwright API)
  ├── accessibility tests (Playwright + axe)
  └── SAST + SCA (Checkmarx One)
        └── all passed ──> Vite build ──> site.tar.gz + SHA-256 uploaded as artifact

PR:    ──> verify (single required status check)
main:  ──> Dev (automatic) ──> Prod (after approval), same artifact
```

Lint runs first because it's the cheapest gate: a formatting slip fails in about a minute instead of after a full Checkmarx scan. The five gates after it run in parallel, and the build only starts when all of them pass. Every job does its own clean `npm ci` from the lockfile, via the shared composite action. Test reports (JUnit XML, the Playwright HTML report and the Checkmarx SARIF) are uploaded as run artifacts even when a gate fails.

The build artifact is built once. Dev and prod receive the identical file, and each deploy checks its SHA-256 before uploading, so what reaches prod is exactly what was tested in dev.

Azure sign-in uses OpenID Connect: GitHub issues a short-lived token that Azure trusts for one repository and one environment. No client secrets or storage keys are stored anywhere. Dev and prod use separate identities, each allowed to write only to its own storage account.

Hashed files in `assets/` are uploaded first with a one-year immutable cache header; `index.html` goes last with `no-cache`, so users always pick up the newest build and never load an index that points at missing files. The smoke test confirms the live site serves the commit SHA embedded in `index.html`.

### BFF contract tests

`tests/contract/schemas/` holds the JSON Schemas describing what the SPA depends on from the BFF. The Playwright specs call the BFF with Playwright's `request` fixture (no browser) and validate each response with Ajv. With no `BFF_BASE_URL` they run against `stub-bff.mjs`, which only proves the contract and tests are consistent. Set the repository variable `BFF_BASE_URL` to your deployed dev BFF to make this gate verify the real service. When the BFF team changes their API, this is the test that tells you before users do.

### Checkmarx One

Add these in Settings, Secrets and variables, Actions:

| Name               | Kind     | Value                                                                        |
| ------------------ | -------- | ---------------------------------------------------------------------------- |
| `CX_BASE_URI`      | Variable | Your region's Checkmarx One URL, for example `https://anz.ast.checkmarx.net` |
| `CX_TENANT`        | Secret   | Your tenant name                                                             |
| `CX_CLIENT_ID`     | Secret   | OAuth client ID from Checkmarx One (Identity and Access Management)          |
| `CX_CLIENT_SECRET` | Secret   | The matching client secret                                                   |

Then replace `<REPLACE_WITH_VERIFIED_SHA>` in `_checks.yml` with the commit SHA of a release from the official `Checkmarx/ast-github-action` repository. The workflow will not run until you do; this is deliberate, because that action receives your Checkmarx credentials.

The scan runs SAST and SCA and fails the job at one or more high-severity finding of either kind (`--threshold "sast-high=1;sca-high=1"`). Adjust the thresholds to your organisation's risk policy. The SARIF report is always kept as an artifact. To also show findings in the Security tab, set the variable `CODE_SCANNING=true`; private repositories need GitHub Code Security for that. Pull requests from forks don't receive secrets, so the scan fails for them by design.

## One-time setup

You need the Azure CLI (`az login` with rights to create resources, app registrations and role assignments) and the GitHub CLI (`gh auth login` as repo admin).

1. Create the GitHub repo and push:

   ```bash
   npm install                      # generates package-lock.json (CI uses npm ci)
   git init -b main && git add . && git commit -m "Initial commit"
   gh repo create coverage-compass --private --source . --push
   ```

2. Run the setup script:

   ```bash
   GITHUB_REPO=<your-user>/coverage-compass ./infra/setup-azure.sh
   ```

   It creates a resource group, a dev and a prod storage account with static website hosting (`index.html` as both index and 404 document), one deploy identity per environment with a federated credential and the Storage Blob Data Contributor role, the `dev` and `prod` GitHub environments with their variables, you as required reviewer on `prod`, and the trunk ruleset. Optional overrides: `LOCATION` (default `australiaeast`), `APP_NAME`, `RG`, `SUFFIX`.

3. Trigger the first deploy from the Actions tab ("Build and deploy" → Run workflow), or merge any PR. Approve the Prod step when prompted.

If you work alone, set `required_approving_review_count` to `0` in `infra/github-ruleset.json` before running the script, otherwise you cannot merge your own PRs. Keep the prod environment reviewer either way.

### Environment variables the workflows read

Set per GitHub environment (`dev`, `prod`) by the script. None are secrets.

| Variable                | Example                                          |
| ----------------------- | ------------------------------------------------ |
| `AZURE_CLIENT_ID`       | App registration client ID for that environment  |
| `AZURE_TENANT_ID`       | Your Entra ID tenant                             |
| `AZURE_SUBSCRIPTION_ID` | Subscription holding the storage accounts        |
| `AZURE_STORAGE_ACCOUNT` | `stccdev1a2b3c`                                  |
| `SITE_URL`              | `https://stccdev1a2b3c.z8.web.core.windows.net/` |

## Hardening before real production use

Pin actions to commit SHAs before the first push: `npm run pin-actions` (needs `gh auth login`) rewrites every `uses:` to a full commit SHA with the tag as a comment and fills in the Checkmarx placeholder with its latest release. Check each printed SHA against the action's releases page. Dependabot keeps pinned SHAs up to date after that.

Deep links return HTTP 404. Static website hosting serves `index.html` for unknown paths so the SPA loads, but with a 404 status. Browsers don't mind; crawlers and some monitors do. Putting Azure Front Door in front adds a proper rewrite rule, a custom domain with managed TLS, and caching.

Stale hashed files from old builds stay in `$web`. They are harmless, and keeping them means users mid-session don't hit missing chunks. Add a lifecycle rule if you want them cleaned up.

Consider adding test coverage thresholds (`@vitest/coverage-v8`), build provenance attestations and caching Playwright browsers once the basics are running.
