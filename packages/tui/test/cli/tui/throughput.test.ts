import { describe, expect, test } from "bun:test"
import type { AssistantMessage, UserMessage } from "@coderrupee/sdk/v2"
import { turnTokensPerSecond } from "../../../src/util/throughput"

const user = (id: string): UserMessage => ({
  id,
  sessionID: "session-1",
  role: "user",
  time: { created: 1_000 },
  agent: "agent",
  model: { providerID: "provider", modelID: "model" },
})

const assistant = (id: string, parentID: string): AssistantMessage => ({
  id,
  sessionID: "session-1",
  role: "assistant",
  parentID,
  time: { created: 0 },
  modelID: "model",
  providerID: "provider",
  mode: "build",
  agent: "agent",
  path: { cwd: "/", root: "/" },
  cost: 0,
  tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
})

describe("turn tokens per second", () => {
  test("aggregates output and reasoning tokens across steps of one turn", () => {
    const parent = "user-1"
    const first = assistant("assistant-1", parent)
    first.time = { created: 6_000, streamed: 10_000, completed: 20_000 }
    first.tokens = { input: 10, output: 20, reasoning: 5, cache: { read: 0, write: 0 } }
    const final = assistant("assistant-2", parent)
    final.time = { created: 24_000, streamed: 30_000, completed: 31_000 }
    final.tokens = { input: 20, output: 30, reasoning: 10, cache: { read: 0, write: 0 } }

    expect(turnTokensPerSecond(final, [user(parent), first, final])).toBe(6.5)
  })

  test("omits the value when any step lacks a stream boundary", () => {
    const parent = "user-1"
    const first = assistant("assistant-1", parent)
    first.time = { created: 6_000, streamed: 10_000, completed: 20_000 }
    first.tokens = { input: 10, output: 20, reasoning: 5, cache: { read: 0, write: 0 } }
    const final = assistant("assistant-2", parent)
    final.time = { created: 24_000, streamed: 30_000, completed: 31_000 }
    final.tokens = { input: 20, output: 30, reasoning: 10, cache: { read: 0, write: 0 } }
    const messages = [user(parent), first, final]

    expect(turnTokensPerSecond(final, messages)).toBe(6.5)
    first.time.streamed = undefined
    expect(turnTokensPerSecond(final, messages)).toBeUndefined()
  })

  test("excludes other turns and omits when no tokens were produced", () => {
    const parent = "user-1"
    const other = assistant("assistant-0", "user-0")
    other.time = { created: 0, streamed: 1_000, completed: 2_000 }
    other.tokens = { input: 0, output: 500, reasoning: 0, cache: { read: 0, write: 0 } }
    const final = assistant("assistant-1", parent)
    final.time = { created: 6_000, streamed: 10_000, completed: 20_000 }
    final.tokens = { input: 10, output: 0, reasoning: 0, cache: { read: 0, write: 0 } }

    expect(turnTokensPerSecond(final, [user("user-0"), other, user(parent), final])).toBeUndefined()
  })
})
