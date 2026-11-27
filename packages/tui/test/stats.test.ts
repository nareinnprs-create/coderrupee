import { describe, expect, test } from "bun:test"
import type { SessionStatsInfo } from "@coderrupee/sdk/v2"
import { statsMetrics, statsNumber } from "../src/feature-plugins/system/stats-data"

const stats: SessionStatsInfo = {
  range: { from: 0, to: 1 },
  sessions: 12,
  subagents: 3,
  prompts: 10,
  steps: 40,
  tokens: { input: 1_500_000, output: 20_000, reasoning: 5_000, cache: { read: 800_000, write: 100 } },
  cost: 12.5,
  tools: { mode: "none" },
  outcomes: { completed: 10, failed: 2 },
  activeDays: 5,
  streak: 3,
  activity: [],
  models: [],
}

describe("stats poster data", () => {
  test("metrics read the headline usage numbers", () => {
    expect(statsMetrics(stats)).toEqual([
      { label: "tokens", value: 2_325_100 },
      { label: "best streak", value: 3 },
      { label: "active days", value: 5 },
      { label: "sessions", value: 12 },
    ])
  })

  test("numbers render in compact notation", () => {
    expect(statsNumber(2_325_100)).toBe("2.3M")
    expect(statsNumber(12)).toBe("12")
  })
})
