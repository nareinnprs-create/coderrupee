import type { SessionStatsInfo } from "@coderrupee/sdk/v2"

type Tokens = SessionStatsInfo["tokens"]

export function statsMetrics(stats: SessionStatsInfo) {
  return [
    {
      label: "tokens",
      value: totalTokens(stats.tokens),
    },
    { label: "best streak", value: stats.streak },
    { label: "active days", value: stats.activeDays },
    { label: "sessions", value: stats.sessions },
  ]
}

export function totalTokens(tokens: Tokens) {
  return tokens.input + tokens.output + tokens.reasoning + tokens.cache.read + tokens.cache.write
}

export function statsNumber(value: number) {
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value)
}
