import { describe, expect, test } from "bun:test"
import { TokenUsage } from "../src/token-usage"

describe("TokenUsage.total", () => {
  test("sums every token bucket including both cache sides", () => {
    expect(
      TokenUsage.total({
        input: 100,
        output: 20,
        reasoning: 5,
        cache: { read: 8, write: 2 },
      }),
    ).toBe(135)
  })

  test("is zero for an all-zero usage", () => {
    expect(
      TokenUsage.total({
        input: 0,
        output: 0,
        reasoning: 0,
        cache: { read: 0, write: 0 },
      }),
    ).toBe(0)
  })
})
