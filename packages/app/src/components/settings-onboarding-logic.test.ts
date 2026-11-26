import { describe, expect, test } from "bun:test"
import {
  ONBOARDING_STEPS,
  buildBudgetPatch,
  buildDefaultAgentPatch,
  nextStep,
  parseBudgetUsd,
  parseWarnAt,
  previousStep,
  type OnboardingStep,
} from "./settings-onboarding-logic"

describe("onboarding steps", () => {
  test("walks providers, keys, budgets, team, done in order", () => {
    expect(ONBOARDING_STEPS).toEqual(["providers", "keys", "budgets", "team", "done"])
    let step: OnboardingStep = ONBOARDING_STEPS[0]
    const walked: OnboardingStep[] = [step]
    while (step !== "done") {
      step = nextStep(step)
      walked.push(step)
    }
    expect(walked).toEqual([...ONBOARDING_STEPS])
  })

  test("never steps outside the wizard", () => {
    expect(nextStep("done")).toBe("done")
    expect(previousStep("providers")).toBe("providers")
    expect(previousStep(nextStep("providers"))).toBe("providers")
  })
})

describe("budget parsing", () => {
  test("accepts positive numbers and rejects the rest", () => {
    expect(parseBudgetUsd("10")).toBe(10)
    expect(parseBudgetUsd(" 2.5 ")).toBe(2.5)
    expect(parseBudgetUsd("")).toBeUndefined()
    expect(parseBudgetUsd("0")).toBeUndefined()
    expect(parseBudgetUsd("-3")).toBeUndefined()
    expect(parseBudgetUsd("abc")).toBeUndefined()
  })

  test("warn-at must be a fraction of 1", () => {
    expect(parseWarnAt("0.8")).toBe(0.8)
    expect(parseWarnAt("1")).toBe(1)
    expect(parseWarnAt("0")).toBeUndefined()
    expect(parseWarnAt("1.5")).toBeUndefined()
    expect(parseWarnAt("")).toBeUndefined()
  })

  test("builds the config patch only when a limit is set", () => {
    expect(buildBudgetPatch("", "")).toBeUndefined()
    expect(buildBudgetPatch("10", "")).toEqual({ budget: { sessionMaxUsd: 10 } })
    expect(buildBudgetPatch("10", "0.5")).toEqual({ budget: { sessionMaxUsd: 10, warnAt: 0.5 } })
    expect(buildBudgetPatch("abc", "0.5")).toBeUndefined()
  })
})

describe("team config", () => {
  test("only accepts primary agents", () => {
    expect(buildDefaultAgentPatch("plan")).toEqual({ default_agent: "plan" })
    expect(buildDefaultAgentPatch("build")).toEqual({ default_agent: "build" })
    expect(buildDefaultAgentPatch("general")).toBeUndefined()
    expect(buildDefaultAgentPatch("")).toBeUndefined()
  })
})
