export const DEFAULTS = {
  income: '95000',
  years: '10',
  debts: '450000',
  children: '2',
  educationPerChild: '60000',
  existingCover: '250000',
  savings: '40000',
}

const amount = (v) => Math.max(0, Number(v) || 0)

/**
 * Needs-based life cover estimate:
 * need = income x years + debts + children x education
 * gap  = need - (existing cover + savings), never below zero
 */
export function estimateCover(input) {
  const parts = {
    income: amount(input.income) * amount(input.years),
    debts: amount(input.debts),
    education: amount(input.children) * amount(input.educationPerChild),
  }
  const need = parts.income + parts.debts + parts.education
  const have = amount(input.existingCover) + amount(input.savings)
  const gap = Math.max(0, need - have)
  return { parts, need, have, gap }
}

const aud = new Intl.NumberFormat('en-AU', {
  style: 'currency',
  currency: 'AUD',
  maximumFractionDigits: 0,
})

export const formatAUD = (v) => aud.format(v)
