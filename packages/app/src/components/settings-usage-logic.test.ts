import { describe, expect, test } from "bun:test"
import { costByDay, formatTokens, formatUsd, successRate } from "./settings-usage-logic"

const session = (id: string, created: string, cost?: number) => ({
  id,
  title: id,
  cost,
  time: { created: new Date(`${created}T00:00:00Z`).getTime() },
})

describe("cost trend", () => {
  test("groups session costs by day, oldest first", () => {
    const days = costByDay([session("a", "2026-01-02", 1), session("b", "2026-01-01", 0.5), session("c", "2026-01-01", 0.25)])
    expect(days).toEqual([
      { date: "2026-01-01", cost: 0.75 },
      { date: "2026-01-02", cost: 1 },
    ])
  })

  test("treats missing cost as zero and keeps at most all days", () => {
    const days = costByDay([session("a", "2026-01-03"), session("b", "2026-01-04", 2)])
    expect(days).toEqual([
      { date: "2026-01-03", cost: 0 },
      { date: "2026-01-04", cost: 2 },
    ])
  })

  test("empty input yields an empty trend", () => {
    expect(costByDay([])).toEqual([])
  })
})

describe("success rate", () => {
  test("completes over total, undefined when nothing ran", () => {
    expect(successRate({ completed: 3, failed: 1 })).toBe(0.75)
    expect(successRate({ completed: 0, failed: 0 })).toBeUndefined()
  })
})

describe("formatting", () => {
  test("usd and token short forms", () => {
    expect(formatUsd(1.5)).toBe("$1.50")
    expect(formatTokens(999)).toBe("999")
    expect(formatTokens(12_400)).toBe("12.4K")
    expect(formatTokens(3_200_000)).toBe("3.2M")
  })
})
