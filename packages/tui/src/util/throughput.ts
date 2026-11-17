import type { AssistantMessage, Message } from "@coderrupee/sdk/v2"

/**
 * Average generation throughput across every assistant step of the turn the
 * given message belongs to, weighted by provider-active time only (stream
 * start to stream end; tool execution is excluded). Omitted when any step is
 * missing a stream boundary or produced no tokens.
 */
export function turnTokensPerSecond(final: AssistantMessage, messages: Message[]) {
  const steps = messages.filter(
    (message): message is AssistantMessage => message.role === "assistant" && message.parentID === final.parentID,
  )
  const durations = steps.flatMap((step) =>
    step.time.streamed === undefined ? [] : [Math.max(0, step.time.streamed - step.time.created)],
  )
  if (steps.length === 0 || durations.length !== steps.length) return
  const output = steps.reduce((total, step) => total + step.tokens.output + step.tokens.reasoning, 0)
  const duration = durations.reduce((total, value) => total + value, 0)
  if (output <= 0 || duration <= 0) return
  // Aggregate before dividing so each step is weighted by its provider-active duration.
  return output / (duration / 1_000)
}
