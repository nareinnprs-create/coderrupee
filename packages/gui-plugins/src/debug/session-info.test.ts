import { describe, expect, test } from "bun:test"
import type { SessionMessageInfo } from "@coderrupee/client/promise"
import { sessionInfoMetrics } from "./session-info"

/* oxlint-disable anti-slop/require-safety-comment-for-type-assertion, typescript-eslint/no-unsafe-type-assertion -- partial message fixtures stand in for the client union */
const message = (value: Record<string, unknown>) => value as unknown as SessionMessageInfo

describe("sessionInfoMetrics", () => {
  test("summarizes messages, tools, tokens, cost and the latest turn", () => {
    const messages = [
      message({ id: "u1", type: "user", time: { created: 1_000 }, text: "hello" }),
      message({
        id: "a1",
        type: "assistant",
        time: { created: 2_000, streamed: 4_000, completed: 5_000 },
        agent: "build",
        model: { providerID: "anthropic", id: "claude" },
        finish: "stop",
        cost: 0.25,
        tokens: { input: 100, output: 20, reasoning: 10, cache: { read: 30, write: 5 } },
        content: [
          { type: "text", text: "hi" },
          { type: "tool", id: "t1", name: "read", state: { status: "completed", input: {}, content: [] } },
        ],
      }),
    ]
    const metrics = sessionInfoMetrics({
      id: "ses_1",
      title: "Demo",
      directory: "/repo",
      time: { created: 1_000, updated: 5_000 },
      messages,
    })

    expect(metrics).toMatchObject({
      id: "ses_1",
      title: "Demo",
      directory: "/repo",
      agent: "build",
      provider: "anthropic",
      model: "claude",
      messages: 2,
      userMessages: 1,
      assistantMessages: 1,
      toolCalls: 1,
      cost: 0.25,
      created: 1_000,
      updated: 5_000,
      tokens: { input: 100, output: 20, reasoning: 10, cacheRead: 30, cacheWrite: 5, total: 165 },
    })
    expect(metrics.latestTurn).toEqual({ messageID: "a1", durationMs: 4_000, tps: 15 })
  })

  test("reports undefined turn values when no step completed", () => {
    const metrics = sessionInfoMetrics({
      id: "ses_2",
      messages: [message({ id: "u1", type: "user", time: { created: 1 }, text: "hello" })],
    })

    expect(metrics.latestTurn).toEqual({ messageID: undefined, durationMs: undefined, tps: undefined })
    expect(metrics.cost).toBeUndefined()
    expect(metrics.tokens.total).toBe(0)
  })
})
