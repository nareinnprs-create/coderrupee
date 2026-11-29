/** What a model charges per million tokens. */
export type UsagePrice = {
  readonly input: number
  readonly cache: { readonly read: number }
}

/**
 * What reading tokens from the provider cache saved against paying the input rate for them, in USD. A cache that
 * costs as much as input, or more, saves nothing.
 */
export function cacheSavings(read: number, price: UsagePrice) {
  if (read <= 0) return 0

  const saved = (price.input - price.cache.read) / 1_000_000

  return saved > 0 ? read * saved : 0
}

export * as Usage from "./usage"
