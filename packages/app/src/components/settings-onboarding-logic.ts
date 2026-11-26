export const ONBOARDING_STEPS = ["providers", "keys", "budgets", "team", "done"] as const

export type OnboardingStep = (typeof ONBOARDING_STEPS)[number]

export function stepIndex(step: OnboardingStep) {
  return ONBOARDING_STEPS.indexOf(step)
}

export function nextStep(step: OnboardingStep) {
  return ONBOARDING_STEPS[Math.min(stepIndex(step) + 1, ONBOARDING_STEPS.length - 1)]
}

export function previousStep(step: OnboardingStep) {
  return ONBOARDING_STEPS[Math.max(stepIndex(step) - 1, 0)]
}

/** Session spend limit in USD; empty or invalid input means "leave unset". */
export function parseBudgetUsd(raw: string) {
  if (!raw.trim()) return undefined
  const value = Number(raw)
  return Number.isFinite(value) && value > 0 ? value : undefined
}

/** Fraction between 0 and 1 where the warning fires; anything else means the default (0.8). */
export function parseWarnAt(raw: string) {
  if (!raw.trim()) return undefined
  const value = Number(raw)
  return Number.isFinite(value) && value > 0 && value <= 1 ? value : undefined
}

export function buildBudgetPatch(sessionMaxUsd: string, warnAt: string) {
  const usd = parseBudgetUsd(sessionMaxUsd)
  if (usd === undefined) return undefined
  const fraction = parseWarnAt(warnAt)
  return { budget: { sessionMaxUsd: usd, ...(fraction !== undefined ? { warnAt: fraction } : {}) } }
}

export function buildDefaultAgentPatch(agent: string) {
  return agent === "build" || agent === "plan" ? { default_agent: agent } : undefined
}
