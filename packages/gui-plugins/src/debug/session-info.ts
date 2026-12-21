import type { SessionMessageInfo } from "@coderrupee/client/promise"
import { SessionTurn } from "@coderrupee/util/session-turn"

export type SessionInfoMetrics = {
  readonly id: string | undefined
  readonly title: string | undefined
  readonly directory: string | undefined
  readonly agent: string | undefined
  readonly provider: string | undefined
  readonly model: string | undefined
  readonly outcome: string | undefined
  readonly messages: number
  readonly userMessages: number
  readonly assistantMessages: number
  readonly toolCalls: number
  readonly tokens: {
    readonly input: number
    readonly output: number
    readonly reasoning: number
    readonly cacheRead: number
    readonly cacheWrite: number
    readonly total: number
  }
  readonly cost: number | undefined
  readonly created: number | undefined
  readonly updated: number | undefined
  readonly latestTurn: {
    readonly messageID: string | undefined
    readonly durationMs: number | undefined
    readonly tps: number | undefined
  }
}

export type SessionInfoInput = {
  readonly id?: string
  readonly title?: string
  readonly directory?: string
  readonly agent?: string
  readonly model?: { readonly providerID: string; readonly id: string }
  readonly outcome?: string
  readonly cost?: number
  readonly time?: { readonly created?: number; readonly updated?: number }
  readonly messages: readonly SessionMessageInfo[]
}

/** Everything the debug bar's session panel shows, derived from the session's messages and info. */
export function sessionInfoMetrics(input: SessionInfoInput): SessionInfoMetrics {
  const messages = input.messages
  let userMessages = 0
  let assistantMessages = 0
  let toolCalls = 0
  let inputTokens = 0
  let outputTokens = 0
  let reasoningTokens = 0
  let cacheRead = 0
  let cacheWrite = 0
  let cost = 0
  let hasCost = false

  for (const message of messages) {
    if (message.type === "user") userMessages += 1

    if (message.type !== "assistant") continue
    assistantMessages += 1
    toolCalls += message.content.filter((part) => part.type === "tool").length

    if (message.tokens) {
      inputTokens += message.tokens.input
      outputTokens += message.tokens.output
      reasoningTokens += message.tokens.reasoning
      cacheRead += message.tokens.cache.read
      cacheWrite += message.tokens.cache.write
    }

    if (typeof message.cost === "number") {
      cost += message.cost
      hasCost = true
    }
  }

  const index = messages.findLastIndex(
    (item) =>
      item.type === "assistant" &&
      Boolean(item.retry || item.error || (item.finish && !["tool-calls", "unknown"].includes(item.finish))),
  )
  const latest = index === -1 ? undefined : messages[index]
  const options = index === -1 ? undefined : { index, legacy: SessionTurn.legacy(messages) }
  const elapsed = latest && options ? SessionTurn.duration(messages, latest, options) : 0
  const lastAssistant = messages.findLast((item) => item.type === "assistant")
  const total = inputTokens + outputTokens + reasoningTokens + cacheRead + cacheWrite

  return {
    id: input.id,
    title: input.title,
    directory: input.directory,
    agent: input.agent ?? lastAssistant?.agent,
    provider: input.model?.providerID ?? lastAssistant?.model.providerID,
    model: input.model?.id ?? lastAssistant?.model.id,
    outcome: input.outcome,
    messages: messages.length,
    userMessages,
    assistantMessages,
    toolCalls,
    tokens: { input: inputTokens, output: outputTokens, reasoning: reasoningTokens, cacheRead, cacheWrite, total },
    cost: input.cost ?? (hasCost ? cost : undefined),
    created: input.time?.created,
    updated: input.time?.updated,
    latestTurn: {
      messageID: latest?.id,
      durationMs: elapsed > 0 ? elapsed : undefined,
      tps: latest && options ? SessionTurn.tokensPerSecond(messages, latest, options) : undefined,
    },
  }
}
