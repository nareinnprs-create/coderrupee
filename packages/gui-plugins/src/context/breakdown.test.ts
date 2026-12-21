import { describe, expect, test } from "bun:test"
import type { SessionMessageInfo } from "@coderrupee/client/promise"
import {
  contextCacheHitRate,
  contextGrowthSeries,
  contextSourceLedger,
  contextUsageSegments,
} from "./breakdown"

/* oxlint-disable anti-slop/require-safety-comment-for-type-assertion, typescript-eslint/no-unsafe-type-assertion -- partial message fixtures stand in for the client union */
const assistant = (id: string, tokens: { input: number; output: number; reasoning: number; cache: { read: number; write: number } }) =>
  ({
    id,
    type: "assistant",
    time: { created: 1 },
    agent: "build",
    model: { providerID: "p", id: "m" },
    content: [],
    tokens,
  }) as unknown as SessionMessageInfo

describe("contextUsageSegments", () => {
  test("splits tokens proportionally and adds unused context room", () => {
    const segments = contextUsageSegments(
      { input: 100, output: 50, reasoning: 25, cache: { read: 200, write: 25 } },
      500,
    )

    expect(segments.map((segment) => [segment.key, segment.tokens])).toEqual([
      ["input", 100],
      ["cacheRead", 200],
      ["cacheWrite", 25],
      ["output", 50],
      ["reasoning", 25],
      ["free", 100],
    ])
    expect(segments.reduce((sum, segment) => sum + segment.share, 0)).toBeCloseTo(1)
    expect(segments.find((segment) => segment.key === "cacheRead")?.share).toBe(0.4)
  })

  test("omits free room without a limit, over the limit, and when there are no tokens", () => {
    expect(contextUsageSegments({ input: 10, output: 0, reasoning: 0, cache: { read: 0, write: 0 } })).toEqual([
      { key: "input", tokens: 10, share: 1 },
    ])
    expect(
      contextUsageSegments({ input: 600, output: 0, reasoning: 0, cache: { read: 0, write: 0 } }, 500).some(
        (segment) => segment.key === "free",
      ),
    ).toBe(false)
    expect(contextUsageSegments({ input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } })).toEqual([])
  })
})

describe("contextCacheHitRate", () => {
  test("is the read cache share of prompt tokens", () => {
    expect(contextCacheHitRate({ input: 100, output: 50, reasoning: 0, cache: { read: 300, write: 100 } })).toBe(60)
    expect(contextCacheHitRate({ input: 0, output: 50, reasoning: 0, cache: { read: 0, write: 0 } })).toBeNull()
  })
})

describe("contextGrowthSeries", () => {
  test("keeps one point per assistant step with usage and accumulates totals", () => {
    const messages = [
      assistant("m1", { input: 100, output: 10, reasoning: 0, cache: { read: 0, write: 0 } }),
      { id: "u1", type: "user", time: { created: 2 }, text: "hi" } as unknown as SessionMessageInfo,
      assistant("m2", { input: 50, output: 20, reasoning: 5, cache: { read: 25, write: 0 } }),
    ]
    const growth = contextGrowthSeries(messages)

    expect(growth.points.map((point) => [point.messageID, point.total, point.cumulative])).toEqual([
      ["m1", 110, 110],
      ["m2", 100, 210],
    ])
    expect(growth.peak).toBe(110)
    expect(growth.cumulative).toBe(210)
    expect(growth.latest?.messageID).toBe("m2")
  })

  test("stops before a reverted message", () => {
    const growth = contextGrowthSeries(
      [
        assistant("m1", { input: 100, output: 0, reasoning: 0, cache: { read: 0, write: 0 } }),
        assistant("m2", { input: 200, output: 0, reasoning: 0, cache: { read: 0, write: 0 } }),
      ],
      "m2",
    )

    expect(growth.points.map((point) => point.messageID)).toEqual(["m1"])
  })
})

describe("contextSourceLedger", () => {
  test("attributes estimated tokens to setup, tool definitions, messages, tool IO and attachments", () => {
    const messages = [
      {
        id: "s1",
        type: "system",
        time: { created: 1 },
        text: "system prompt ".repeat(10),
      },
      {
        id: "u1",
        type: "user",
        time: { created: 2 },
        text: "user message ".repeat(10),
        files: [{ uri: "data:text/plain;base64,AA", mime: "text/plain", name: "a.txt", source: { type: "inline" } }],
      },
      {
        id: "a1",
        type: "assistant",
        time: { created: 3 },
        agent: "build",
        model: { providerID: "p", id: "m" },
        content: [
          { type: "text", text: "assistant answer ".repeat(10) },
          { type: "reasoning", text: "thinking ".repeat(10) },
          {
            type: "tool",
            id: "t1",
            name: "read",
            state: {
              status: "completed",
              input: { path: "a.txt" },
              content: [{ type: "text", text: "file contents ".repeat(10) }],
            },
          },
          {
            type: "tool",
            id: "t2",
            name: "grep",
            state: { status: "completed", input: { pattern: "x" }, content: [] },
          },
        ],
      },
    ] as unknown as SessionMessageInfo[]
    const ledger = contextSourceLedger(messages)
    const entry = (key: string) => ledger.entries.find((item) => item.key === key)

    expect(ledger.estimated).toBe(true)
    expect(entry("setup")?.tokens).toBeGreaterThan(0)
    expect(entry("tools")).toMatchObject({ items: 2, tokens: 96 })
    expect(entry("messages")?.tokens).toBeGreaterThan(0)
    expect(entry("toolIO")?.tokens).toBeGreaterThan(0)
    expect(entry("attachments")).toMatchObject({ items: 1, tokens: 16 })
    expect(ledger.entries.reduce((sum, item) => sum + item.tokens, 0)).toBe(ledger.total)
    expect(ledger.entries.reduce((sum, item) => sum + item.share, 0)).toBeCloseTo(1)
  })
})
