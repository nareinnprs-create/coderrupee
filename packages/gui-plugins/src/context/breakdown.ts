import type { SessionMessageInfo } from "@coderrupee/client/promise"

export type ContextTokenUsage = {
  readonly input: number
  readonly output: number
  readonly reasoning: number
  readonly cache: { readonly read: number; readonly write: number }
}

export type UsageSegmentKey = "input" | "cacheRead" | "cacheWrite" | "output" | "reasoning" | "free"

export type UsageSegment = {
  readonly key: UsageSegmentKey
  readonly tokens: number
  /** Share of the map, 0 to 1. */
  readonly share: number
}

export type ContextGrowthPoint = {
  readonly messageID: string
  readonly time: number
  readonly total: number
  /** Sum of every point's total up to and including this one. */
  readonly cumulative: number
  readonly input: number
  readonly output: number
  readonly reasoning: number
  readonly cacheRead: number
  readonly cacheWrite: number
}

export type ContextGrowth = {
  readonly points: readonly ContextGrowthPoint[]
  readonly peak: number
  readonly cumulative: number
  readonly latest: ContextGrowthPoint | undefined
}

export type ContextSourceKey = "setup" | "tools" | "messages" | "toolIO" | "attachments"

export type ContextSourceEntry = {
  readonly key: ContextSourceKey
  readonly tokens: number
  /** Share of the ledger total, 0 to 1. */
  readonly share: number
  /** Distinct tools or messages that fed the estimate. */
  readonly items: number
}

export type ContextSourceLedger = {
  readonly entries: readonly ContextSourceEntry[]
  readonly total: number
  /** The server has no request-level split, so every entry is estimated from message content. */
  readonly estimated: true
}

const TOOL_DEFINITION_TOKENS = 48
const ATTACHMENT_METADATA_TOKENS = 16

/** The latest request's tokens as proportional segments. With a context limit, the unused room is a `free` segment. */
export function contextUsageSegments(tokens: ContextTokenUsage, limit?: number): UsageSegment[] {
  const raw: readonly [UsageSegmentKey, number][] = [
    ["input", tokens.input],
    ["cacheRead", tokens.cache.read],
    ["cacheWrite", tokens.cache.write],
    ["output", tokens.output],
    ["reasoning", tokens.reasoning],
  ]
  const total = raw.reduce((sum, [, value]) => sum + value, 0)
  const denominator = limit && limit > total ? limit : total

  if (denominator <= 0) return []

  const segments: UsageSegment[] = raw
    .filter(([, value]) => value > 0)
    .map(([key, value]) => ({ key, tokens: value, share: value / denominator }))

  if (limit && limit > total) {
    segments.push({ key: "free", tokens: limit - total, share: (limit - total) / denominator })
  }

  return segments
}

/** Read-cache share of prompt tokens, as a rounded percentage; null without prompt tokens. */
export function contextCacheHitRate(tokens: ContextTokenUsage): number | null {
  const prompt = tokens.input + tokens.cache.read + tokens.cache.write

  if (prompt <= 0) return null

  return Math.round((tokens.cache.read / prompt) * 100)
}

/** Context size of each assistant step that reported usage, in order, with a running total. */
export function contextGrowthSeries(messages: readonly SessionMessageInfo[], revertMessageID?: string): ContextGrowth {
  const points: ContextGrowthPoint[] = []
  let cumulative = 0

  for (const message of messages) {
    if (revertMessageID && message.id === revertMessageID) break

    if (message.type !== "assistant" || !message.tokens) continue
    const tokens = message.tokens
    const total = tokens.input + tokens.output + tokens.reasoning + tokens.cache.read + tokens.cache.write

    cumulative += total
    points.push({
      messageID: message.id,
      time: message.time.created,
      total,
      cumulative,
      input: tokens.input,
      output: tokens.output,
      reasoning: tokens.reasoning,
      cacheRead: tokens.cache.read,
      cacheWrite: tokens.cache.write,
    })
  }

  return {
    points,
    peak: points.reduce((peak, point) => Math.max(peak, point.total), 0),
    cumulative,
    latest: points.at(-1),
  }
}

/**
 * Estimates where the active context's tokens come from. Request-level system prompts and tool schemas are not
 * stored, so setup and tool definitions are inferred from the session's messages and the tools it called.
 */
export function contextSourceLedger(messages: readonly SessionMessageInfo[]): ContextSourceLedger {
  const totals: Record<ContextSourceKey, number> = {
    setup: 0,
    tools: 0,
    messages: 0,
    toolIO: 0,
    attachments: 0,
  }
  const items: Record<ContextSourceKey, number> = {
    setup: 0,
    tools: 0,
    messages: 0,
    toolIO: 0,
    attachments: 0,
  }
  const tools = new Set<string>()

  for (const message of messages) {
    switch (message.type) {
      case "user":
        totals.messages += estimate(message.text)
        items.messages += 1
        totals.attachments += (message.files?.length ?? 0) * ATTACHMENT_METADATA_TOKENS
        items.attachments += message.files?.length ?? 0
        break
      case "system":
      case "synthetic":
        totals.setup += estimate(message.text)
        items.setup += 1
        break
      case "skill":
        totals.setup += estimate(message.text)
        items.setup += 1
        break
      case "compaction":
        if (message.status === "failed") break
        totals.setup += estimate(message.summary) + estimate("recent" in message ? (message.recent ?? "") : "")
        items.setup += 1
        break
      case "shell":
        totals.toolIO += estimate(message.command) + estimate(message.output?.output ?? "")
        items.toolIO += 1
        break
      case "assistant":
        for (const part of message.content) {
          if (part.type === "text" || part.type === "reasoning") {
            totals.messages += estimate(part.text)
            items.messages += 1
            continue
          }

          if (part.type !== "tool") continue
          tools.add(part.name)
          totals.toolIO += estimate(safeJson(part.state.input)) + estimateToolContent(part.state)
          items.toolIO += 1
        }
        break
      default:
        break
    }
  }

  totals.tools = tools.size * TOOL_DEFINITION_TOKENS
  items.tools = tools.size

  const total = Object.values(totals).reduce((sum, value) => sum + value, 0)
  const keys: readonly ContextSourceKey[] = ["setup", "tools", "messages", "toolIO", "attachments"]

  return {
    entries: keys.map((key) => ({
      key,
      tokens: totals[key],
      share: total > 0 ? totals[key] / total : 0,
      items: items[key],
    })),
    total,
    estimated: true,
  }
}

function estimate(text: string) {
  return Math.ceil(text.trim().length / 4)
}

function safeJson(value: unknown) {
  try {
    return JSON.stringify(value) ?? ""
  } catch {
    return ""
  }
}

function estimateToolContent(state: {
  readonly status: string
  readonly content?: readonly { readonly type: string; readonly text?: string; readonly name?: string | null }[]
}) {
  if (!state.content) return 0

  return state.content.reduce((sum, part) => {
    if (part.type === "text") return sum + estimate(part.text ?? "")
    if (part.type === "file") return sum + ATTACHMENT_METADATA_TOKENS + estimate(part.name ?? "")

    return sum
  }, 0)
}
