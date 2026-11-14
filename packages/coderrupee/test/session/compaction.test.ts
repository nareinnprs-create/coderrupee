import { describe, expect, test } from "bun:test"
import type { ConfigV1 } from "@coderrupee/core/v1/config/config"
import type { SessionV1 } from "@coderrupee/core/v1/session"
import type { Provider } from "@/provider/provider"
import { Token } from "@/util/token"
import { contextWindow, isLead, isOverflow, resolveReserved, usable } from "@/session/overflow"
import { flattenTranscript } from "@/session/compaction"

// Ports of upstream compaction fixes (cb1e58fe44, 33726e8fc1, 6700dd87b5, ac68d6a929, fd6589239e):
// the window is capped at min(input, context); an oversized reserve is ignored; reserves accept a
// window share; transcripts shorten oldest first, one level at a time, newest never omitted.

const cfg = (compaction: Record<string, unknown>): ConfigV1.Info => ({ compaction }) as unknown as ConfigV1.Info

const model = (limit: { context?: number; input?: number; output?: number }): Provider.Model =>
  ({ limit: { context: limit.context ?? 0, input: limit.input ?? 0, output: limit.output ?? 0 } }) as unknown as Provider.Model

const tokens = (total: number) =>
  ({ total, input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } }) as unknown as SessionV1.Assistant["tokens"]

let nextID = 1
const user = (text: string): SessionV1.WithParts => ({
  info: {
    id: `m${nextID++}`,
    sessionID: "s" as SessionV1.User["sessionID"],
    role: "user",
    time: { created: 0 },
    agent: "user",
    model: { providerID: "p" as never, modelID: "m" as never },
    tools: {},
    mode: "",
  } as unknown as SessionV1.User,
  parts: [{ type: "text", text, id: `p${nextID++}`, messageID: "", sessionID: "" } as SessionV1.TextPart],
})

const toolExchange = (call: string, output: string): SessionV1.WithParts => ({
  info: {
    id: `m${nextID++}`,
    sessionID: "s" as never,
    role: "assistant",
    time: { created: 0 },
    parentID: "",
    modelID: "m" as never,
    providerID: "p" as never,
    mode: "",
    agent: "agent",
    path: { cwd: "/", root: "/" },
    cost: 0,
    tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
  } as unknown as SessionV1.Assistant,
  parts: [
    {
      type: "tool",
      tool: "bash",
      state: { status: "completed", input: { command: call }, output, time: { start: 0, end: 0 } },
    } as unknown as SessionV1.ToolPart,
  ],
})

describe("contextWindow", () => {
  test("input limit above the context window cannot be used in full", () => {
    expect(contextWindow(model({ context: 100_000, input: 200_000 }))).toBe(100_000)
    expect(contextWindow(model({ context: 100_000, input: 80_000 }))).toBe(80_000)
  })

  test("an unknown limit falls back to the other", () => {
    expect(contextWindow(model({ context: 100_000 }))).toBe(100_000)
    expect(contextWindow(model({ input: 50_000 }))).toBe(50_000)
    expect(contextWindow(model({}))).toBe(0)
  })
})

describe("resolveReserved", () => {
  const fallback = 5_000
  test("tokens below the window pass through", () => {
    expect(resolveReserved(10_000, 100_000, fallback)).toBe(10_000)
  })

  test("a reserve that leaves no room is ignored", () => {
    expect(resolveReserved(200_000, 100_000, fallback)).toBe(fallback)
    expect(resolveReserved("150%", 100_000, fallback)).toBe(fallback)
  })

  test("a share of the window", () => {
    expect(resolveReserved("20%", 100_000, fallback)).toBe(20_000)
    expect(resolveReserved("0%", 100_000, fallback)).toBe(0)
    expect(resolveReserved("12.5%", 100_000, fallback)).toBe(12_500)
  })

  test("malformed values fall back", () => {
    expect(resolveReserved(undefined, 100_000, fallback)).toBe(fallback)
    expect(resolveReserved("lots", 100_000, fallback)).toBe(fallback)
    expect(resolveReserved("20", 100_000, fallback)).toBe(fallback)
  })
})

describe("usable", () => {
  test("is measured against the capped window", () => {
    // input 200k is unusable beyond the 100k context window; 100k is small enough that the default
    // reserve falls back to a 15% share.
    const result = usable({ cfg: cfg({}), model: model({ context: 100_000, input: 200_000, output: 32_000 }) })
    expect(result).toBe(100_000 - 15_000)
  })

  test("a window share reserve resolves against the capped window", () => {
    const result = usable({
      cfg: cfg({ reserved: "20%" }),
      model: model({ context: 100_000, input: 200_000, output: 32_000 }),
    })
    expect(result).toBe(80_000)
  })

  test("small windows keep usable space: the reserve falls back to a 15% share", () => {
    // 24k context, 24k output: a 20k reserve would trigger compaction at 4k; the share keeps 20.4k usable.
    const small = usable({ cfg: cfg({}), model: model({ context: 24_000, input: 24_000, output: 24_000 }) })
    expect(small).toBe(24_000 - Math.floor(24_000 * 0.15))
  })

  test("tiny windows keep at least 1k of headroom, so compaction never thrashes", () => {
    const tiny = usable({ cfg: cfg({}), model: model({ context: 8_000, input: 8_000, output: 8_000 }) })
    expect(tiny).toBe(8_000 - 1_200)
    expect(isOverflow({ cfg: cfg({}), model: model({ context: 8_000, input: 8_000, output: 8_000 }), tokens: tokens(0) })).toBe(false)
  })

  test("large windows keep the full default reserve", () => {
    const large = usable({ cfg: cfg({}), model: model({ context: 1_000_000, input: 1_000_000, output: 64_000 }) })
    expect(large).toBe(1_000_000 - 20_000)
  })
})

describe("isLead", () => {
  const base = { model: model({ context: 100_000, input: 0, output: 32_000 }), outputTokenMax: undefined }

  test("fires within the lead of the ceiling", () => {
    // usable = 85k, lead capped at 42.5k -> fires at 45k
    expect(isLead({ ...base, cfg: cfg({}), tokens: tokens(45_000) })).toBe(true)
  })

  test("stays off below the lead", () => {
    expect(isLead({ ...base, cfg: cfg({}), tokens: tokens(10_000) })).toBe(false)
  })

  test("off when auto compaction is disabled", () => {
    expect(isLead({ ...base, cfg: cfg({ auto: false }), tokens: tokens(90_000) })).toBe(false)
    expect(isOverflow({ ...base, cfg: cfg({ auto: false }), tokens: tokens(90_000) })).toBe(false)
  })
})

describe("flattenTranscript", () => {
  test("a transcript within the room is untouched", () => {
    const result = flattenTranscript([user("hello"), toolExchange("ls", "file.txt")], { room: 10_000 })
    expect(result?.omitted).toBe(0)
    expect(result?.text).toContain("hello")
    expect(result?.text).toContain("file.txt")
    expect(result?.text).toContain("ls")
  })

  test("shortens the oldest exchange first, one level at a time", () => {
    const old = user("a".repeat(10_000))
    const recent = user("keep me")
    // Room sized to exactly the oldest exchange clipped to TRANSCRIPT_CLIP at its ends (level 3) plus the newest
    // whole: the ladder must stop there, losing the oldest's middle detail but nothing else.
    const clippedOld = Token.estimate(`[User]: ${"a".repeat(2_000)}\n[clipped]\n${"a".repeat(2_000)}`) + 1
    const recentSize = Token.estimate("[User]: keep me") + 1
    const result = flattenTranscript([old, recent], { room: clippedOld + recentSize })
    expect(result).toBeDefined()
    expect(result?.text).toContain("[clipped]")
    expect(result?.text).toContain("keep me")
    expect(result?.text).not.toContain("a".repeat(10_000))
    expect(result?.omitted).toBe(0)
  })

  test("the newest exchange is never omitted", () => {
    const old = user("a".repeat(10_000))
    const recent = toolExchange("new", "y".repeat(9_000))
    const callLine = `[Assistant tool call]: bash({"command":"new"})`
    // Room sized so only the newest exchange at level 2 (tool output omitted) fits: the oldest is omitted entirely,
    // and the newest, whose only remaining content a level-3 render would empty, keeps its call line.
    const room = Token.estimate(`${callLine}\n[Tool result omitted]`) + 2
    const result = flattenTranscript([old, recent], { room })
    expect(result).toBeDefined()
    expect(result?.text).toContain(callLine)
    expect(result?.omitted).toBe(1)
    expect(result?.text).toMatch(/^\[1 older exchange omitted\]/)
  })

  test("undefined when even the newest shortened exchange does not fit", () => {
    const huge = user("z".repeat(50_000))
    expect(flattenTranscript([huge], { room: 100 })).toBeUndefined()
  })

  test("startLevel begins exchanges already shortened, for an overflow trigger", () => {
    const exchange = user("u".repeat(6_000))
    const clipped = flattenTranscript([exchange], { room: 10_000, startLevel: 3 })
    expect(clipped?.text).toContain("[clipped]")
    expect(clipped?.text).not.toContain("u".repeat(6_000))
  })
})
