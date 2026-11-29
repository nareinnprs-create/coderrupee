import { describe, expect, test } from "bun:test"
import { cacheSavings } from "../../src/session/usage"

const price = (input: number, read: number) => ({ input, cache: { read } })

describe("session.usage cacheSavings", () => {
  test("saves the difference between the input rate and the cache rate", () => {
    // 1M read tokens at $3 input and $0.30 cache read save $2.70.
    expect(cacheSavings(1_000_000, price(3, 0.3))).toBeCloseTo(2.7, 6)
  })

  test("scales with the tokens read", () => {
    expect(cacheSavings(500_000, price(3, 0.3))).toBeCloseTo(1.35, 6)
  })

  test("saves nothing when the cache costs as much as input", () => {
    expect(cacheSavings(1_000_000, price(3, 3))).toBe(0)
    expect(cacheSavings(1_000_000, price(1, 2))).toBe(0)
  })

  test("saves nothing when no tokens were read", () => {
    expect(cacheSavings(0, price(3, 0.3))).toBe(0)
    expect(cacheSavings(-10, price(3, 0.3))).toBe(0)
  })
})
