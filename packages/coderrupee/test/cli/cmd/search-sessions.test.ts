import { describe, expect, test } from "bun:test"
import { SearchSessions } from "@/cli/cmd/search-sessions"

describe("search snippet", () => {
  test("centers on the match and flattens newlines", () => {
    const text = "prefix\nwe solved X with a cache\nsuffix"
    expect(SearchSessions.snippet(text, "solved")).toBe("…prefix we solved X with a cache suffix…")
  })

  test("returns undefined when the query is absent", () => {
    expect(SearchSessions.snippet("nothing here", "cache")).toBeUndefined()
  })

  test("matches case-insensitively", () => {
    expect(SearchSessions.snippet("Use Bun APIs", "bun")).toBe("…Use Bun APIs…")
  })
})
