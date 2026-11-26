import { describe, expect, test } from "bun:test"
import { buildPrompt, completeLines, errorPattern, matchErrors, shouldTrigger } from "../../../src/cli/cmd/watch-logic"

const LOG = [
  "2026-01-01 09:00 INFO server started",
  "2026-01-01 09:01 ERROR TypeError: cannot read properties of undefined",
  "2026-01-01 09:01 ERROR TypeError: cannot read properties of undefined",
  "2026-01-01 09:02 WARN slow request",
]

describe("watch error matching", () => {
  test("matches unique error lines only", () => {
    const matches = matchErrors(LOG, errorPattern({})!)
    expect(matches).toEqual(["2026-01-01 09:01 ERROR TypeError: cannot read properties of undefined"])
  })

  test("honors a custom pattern and rejects invalid regexes", () => {
    expect(matchErrors(LOG, errorPattern({ pattern: "slow" })!)).toEqual(["2026-01-01 09:02 WARN slow request"])
    expect(errorPattern({ pattern: "(" })).toBeUndefined()
  })

  test("caps matches at ten", () => {
    const many = Array.from({ length: 40 }, (_, i) => `ERROR failure ${i}`)
    expect(matchErrors(many, errorPattern({})!)).toHaveLength(10)
  })

  test("keeps the trailing partial line out of the match set", () => {
    const { lines, remainder } = completeLines("ERROR first\nERROR second\nERROR thi")
    expect(lines).toEqual(["ERROR first", "ERROR second"])
    expect(remainder).toBe("ERROR thi")
  })
})

describe("watch triggering", () => {
  test("runs one fix session at a time with a cooldown", () => {
    expect(shouldTrigger({ running: true, lastRun: 0 }, 60_000)).toBe(false)
    expect(shouldTrigger({ running: false, lastRun: 0 }, 60_000)).toBe(true)
    expect(shouldTrigger({ running: false, lastRun: 45_000 }, 60_000)).toBe(false)
    expect(shouldTrigger({ running: false, lastRun: 45_000 }, 60_000, 10_000)).toBe(true)
  })
})

describe("watch prompt", () => {
  test("includes the file, the errors and the fix instruction", () => {
    const prompt = buildPrompt("app.log", ["ERROR a", "ERROR b"])
    expect(prompt).toContain("app.log")
    expect(prompt).toContain("ERROR a")
    expect(prompt).toContain("ERROR b")
    expect(prompt).toContain("fix")
  })

  test("a custom prompt replaces the default instruction", () => {
    const prompt = buildPrompt("app.log", ["ERROR a"], "restart the queue worker")
    expect(prompt).toContain("restart the queue worker")
    expect(prompt).not.toContain("Find the cause")
  })
})
