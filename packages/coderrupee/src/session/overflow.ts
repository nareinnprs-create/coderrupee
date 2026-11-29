import { ConfigV1 } from "@coderrupee/core/v1/config/config"
import { SessionV1 } from "@coderrupee/core/v1/session"
import type { Provider } from "@/provider/provider"
import { ProviderTransform } from "@/provider/transform"

const COMPACTION_BUFFER = 20_000
/**
 * Tokens before the ceiling at which compaction starts. Writing a summary takes 30-60s, and in that time the
 * conversation keeps growing, so compaction begins this far ahead of the wall instead of at it.
 * (Upstream starts a background summary at this distance; our compaction cannot be held for a later swap-in,
 * so it runs through the normal path early instead.)
 */
export const PRECOMPUTE_LEAD = 60_000

/**
 * The largest prompt the model takes. Unknown limits are reported as 0, and an unknown input limit falls back to the
 * context window. The context window also holds the reply, so an input limit above it, as some catalogs and config
 * overrides report, cannot be used in full.
 */
export function contextWindow(model: Provider.Model): number {
  const limit = model.limit
  return limit.input && limit.context ? Math.min(limit.input, limit.context) : (limit.input || limit.context)
}

/**
 * Resolves the configured reserve: tokens, a window share such as "20%", or `fallback` when unset or malformed.
 * A reserve that leaves no room, such as one set for a larger model, is ignored.
 */
export function resolveReserved(reserved: number | string | undefined, window: number, fallback: number): number {
  if (typeof reserved === "number") return reserved < window ? reserved : fallback
  const share = typeof reserved === "string" ? reserved.match(/^(\d+(?:\.\d+)?)%$/) : undefined
  if (!share) return fallback
  const value = Math.floor((window * Number(share[1])) / 100)
  return value < window ? value : fallback
}

export function usable(input: {
  cfg: ConfigV1.Info
  model: Provider.Model
  outputTokenMax?: number
}) {
  const window = contextWindow(input.model)
  if (window === 0) return 0

  const maxOutput = ProviderTransform.maxOutputTokens(input.model, input.outputTokenMax)
  const defaultReserve = input.model.limit.input ? Math.min(COMPACTION_BUFFER, maxOutput) : maxOutput
  // On small windows a full reserve would leave no usable space (or none at all, compacting on every step),
  // so the default falls back to a 15% share, never below 1k of headroom for the reply.
  const fallback = Math.min(defaultReserve, Math.max(Math.floor(window * 0.15), 1_000))
  const reserved = resolveReserved(input.cfg.compaction?.reserved, window, fallback)
  return Math.max(0, window - reserved)
}

const tokenCount = (tokens: SessionV1.Assistant["tokens"]) =>
  tokens.total || tokens.input + tokens.output + tokens.cache.read + tokens.cache.write

export function isOverflow(input: {
  cfg: ConfigV1.Info
  tokens: SessionV1.Assistant["tokens"]
  model: Provider.Model
  outputTokenMax?: number
}) {
  if (input.cfg.compaction?.auto === false) return false
  if (input.model.limit.context === 0) return false
  return tokenCount(input.tokens) >= usable(input)
}

/** True within `PRECOMPUTE_LEAD` of the ceiling, so compaction finishes before the provider rejects a request. */
export function isLead(input: {
  cfg: ConfigV1.Info
  tokens: SessionV1.Assistant["tokens"]
  model: Provider.Model
  outputTokenMax?: number
}) {
  if (input.cfg.compaction?.auto === false) return false
  if (input.model.limit.context === 0) return false
  const ceiling = usable(input)
  // A lead larger than half the remaining room would rewrite history before the summary covers more than the last one.
  return tokenCount(input.tokens) >= ceiling - Math.min(PRECOMPUTE_LEAD, ceiling / 2)
}
