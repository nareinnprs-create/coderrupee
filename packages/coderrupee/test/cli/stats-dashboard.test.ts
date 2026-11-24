import { describe, expect, test } from "bun:test"
import { renderDashboard } from "../../src/cli/cmd/stats-dashboard"

const empty = { input: 0, output: 0, cache: { read: 0, write: 0 } }

describe("cli.stats dashboard", () => {
  test("renders the totals, models and projects", () => {
    const html = renderDashboard({
      totalSessions: 3,
      totalMessages: 42,
      totalCost: 1.25,
      cacheSavings: 0.4,
      days: 2,
      costPerDay: 0.625,
      totalTokens: { input: 1_000, output: 500, cache: { read: 250, write: 100 } },
      modelUsage: {
        "coderrupee/cheap": { messages: 30, cost: 0.5, cacheSavings: 0.4, tokens: empty },
      },
      projectUsage: {
        proj_a: { sessions: 2, cost: 1, tokens: empty },
        proj_b: { sessions: 1, cost: 0.25, tokens: empty },
      },
    })

    expect(html).toContain("3 sessions over 2 day(s)")
    expect(html).toContain("$1.25")
    expect(html).toContain("cache saved $0.40")
    expect(html).toContain("coderrupee/cheap")
    expect(html).toContain("proj_a")
    expect(html).toContain("1.0K")
  })

  test("escapes project ids so a name cannot inject markup", () => {
    const html = renderDashboard({
      totalSessions: 1,
      totalMessages: 0,
      totalCost: 0,
      cacheSavings: 0,
      days: 1,
      costPerDay: 0,
      totalTokens: empty,
      modelUsage: {},
      projectUsage: { "<script>": { sessions: 1, cost: 0, tokens: empty } },
    })

    expect(html).toContain("&lt;script&gt;")
    expect(html).not.toContain("<script>")
  })
})
