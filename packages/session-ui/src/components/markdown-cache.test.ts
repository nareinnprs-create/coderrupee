import { expect, test } from "bun:test"

import { getCachedMarkdown, getReadyMarkdown, touchCachedMarkdown, type MarkdownCacheEntry } from "./markdown-cache"

// The cache cap is the module's private `max`.
const CACHE_MAX = 200

const entry = (raw: string): MarkdownCacheEntry => ({ raw, hash: String(raw.length), html: `<p>${raw}</p>` })

test("cache evicts oldest beyond the cap", () => {
  // The module cache is process-global; run against fresh keys.
  const prefix = `cap-test-${Date.now()}-`
  const total = CACHE_MAX + 25
  for (let index = 0; index < total; index++) touchCachedMarkdown(`${prefix}${index}`, entry(`raw-${index}`))

  // Every key just written is subject to the cap: the newest survive, the
  // oldest of this batch are gone.
  expect(getCachedMarkdown(`${prefix}${total - 1}`)).toBeDefined()
  expect(getCachedMarkdown(`${prefix}${total - CACHE_MAX}`)).toBeDefined()
  expect(getCachedMarkdown(`${prefix}0`)).toBeUndefined()
})

test("touching refreshes recency so touched keys survive eviction", () => {
  const prefix = `lru-test-${Date.now()}-`
  for (let index = 0; index < CACHE_MAX; index++) touchCachedMarkdown(`${prefix}${index}`, entry(`raw-${index}`))

  // Refresh the oldest quarter, then push the cache past its cap by more than
  // the untouched remainder so untouched keys evict first.
  for (let index = 0; index < CACHE_MAX / 4; index++) {
    const key = `${prefix}${index}`
    const cached = getCachedMarkdown(key)
    expect(cached).toBeDefined()
    touchCachedMarkdown(key, cached!)
  }
  const fresh = CACHE_MAX / 2 + 10
  for (let index = 0; index < fresh; index++) touchCachedMarkdown(`${prefix}new-${index}`, entry(`new-${index}`))

  // Refreshed keys were treated as most-recent and survived.
  expect(getCachedMarkdown(`${prefix}0`)).toBeDefined()
  expect(getCachedMarkdown(`${prefix}${CACHE_MAX / 4 - 1}`)).toBeDefined()
  // Untouched oldest keys were evicted first.
  expect(getCachedMarkdown(`${prefix}${CACHE_MAX / 2}`)).toBeUndefined()
})

test("ready lookup hits only on a matching source", () => {
  const key = `mismatch-test-${Date.now()}`
  touchCachedMarkdown(key, entry("original"))

  const hit = getReadyMarkdown({ raw: "original", src: "original" }, key)
  expect(hit).toBeDefined()
  // A hit returns the cached entry itself.
  expect(hit).toBe(getCachedMarkdown(key))
  // A source mismatch never serves the stale cached entry.
  expect(getReadyMarkdown({ raw: "changed", src: "changed" }, key)).not.toBe(hit)
})
