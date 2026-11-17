import { describe, expect, test } from "bun:test"
import { cycleVerbosity, effectiveToggle, verbosityHidesPart, verbosityLevels } from "../../../src/routes/session/verbosity"

describe("session verbosity", () => {
  test("cycles low -> medium -> high -> low", () => {
    expect([...verbosityLevels]).toEqual(["low", "medium", "high"])
    expect(cycleVerbosity("low")).toBe("medium")
    expect(cycleVerbosity("medium")).toBe("high")
    expect(cycleVerbosity("high")).toBe("low")
  })

  test("low hides every non-text part; other levels hide nothing", () => {
    expect(verbosityHidesPart("low", "text")).toBe(false)
    expect(verbosityHidesPart("low", "tool")).toBe(true)
    expect(verbosityHidesPart("low", "reasoning")).toBe(true)
    expect(verbosityHidesPart("medium", "tool")).toBe(false)
    expect(verbosityHidesPart("high", "tool")).toBe(false)
  })

  test("high forces detail toggles on; medium defers to the raw toggle", () => {
    expect(effectiveToggle("high", false)).toBe(true)
    expect(effectiveToggle("high", true)).toBe(true)
    expect(effectiveToggle("medium", false)).toBe(false)
    expect(effectiveToggle("medium", true)).toBe(true)
    expect(effectiveToggle("low", true)).toBe(true)
    expect(effectiveToggle("low", false)).toBe(false)
  })
})
