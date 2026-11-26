import { describe, expect, test } from "bun:test"
import { Market } from "@/cli/cmd/market"

describe("market registry entries", () => {
  test("flattens skills and mcp entries with their kinds", () => {
    const result = Market.entries({
      skills: [{ name: "review-kit", description: "review checklist", url: "https://x/review-kit.md" }],
      mcp: [{ name: "github", url: "https://x/github.json" }],
    })
    expect(result).toHaveLength(2)
    expect(result[0].kind).toBe("skill")
    expect(result[1].kind).toBe("mcp")
    expect(result[1].description).toBeUndefined()
  })

  test("empty registry yields no entries", () => {
    expect(Market.entries({})).toEqual([])
  })
})
