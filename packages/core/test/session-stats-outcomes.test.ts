import { describe, expect, test } from "bun:test"
import { countOutcomes } from "../src/session/stats"

const row = (sessionID: string, overrides: Partial<{ parentID: string; type: string; hasError: number }> = {}) => ({
  sessionID,
  parentID: overrides.parentID ?? null,
  type: overrides.type ?? "assistant",
  hasError: overrides.hasError ?? null,
})

describe("session stats outcomes", () => {
  test("a session with assistant steps and no error is completed", () => {
    const rows = [row("s1", { type: "user" }), row("s1"), row("s1")]
    expect(countOutcomes(rows)).toEqual({ completed: 1, failed: 0 })
  })

  test("any assistant error fails the session", () => {
    const rows = [row("s1"), row("s1", { hasError: 1 }), row("s1")]
    expect(countOutcomes(rows)).toEqual({ completed: 0, failed: 1 })
  })

  test("subagent sessions do not count", () => {
    const rows = [row("child", { parentID: "s1" }), row("child", { parentID: "s1", hasError: 1 })]
    expect(countOutcomes(rows)).toEqual({ completed: 0, failed: 0 })
  })

  test("sessions without assistant steps are not counted", () => {
    expect(countOutcomes([row("s1", { type: "user" })])).toEqual({ completed: 0, failed: 0 })
  })

  test("counts a mix of completed and failed root sessions", () => {
    const rows = [
      row("a"),
      row("b", { hasError: 1 }),
      row("c"),
      row("c", { hasError: 1 }),
      row("d"),
    ]
    expect(countOutcomes(rows)).toEqual({ completed: 2, failed: 2 })
  })
})
