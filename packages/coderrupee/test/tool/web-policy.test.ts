import { describe, expect, test } from "bun:test"
import { isAllowed } from "../../src/tool/web-policy"

describe("web policy isAllowed", () => {
  test("allows everything when no policy is set", () => {
    expect(isAllowed("https://example.com/page", undefined)).toBe(true)
    expect(isAllowed("https://example.com/page", {})).toBe(true)
    expect(isAllowed("https://example.com/page", { allow: [], deny: [] })).toBe(true)
  })

  test("allow list permits matching URLs and blocks the rest", () => {
    const policy = { allow: ["https://docs.example.com/*"] }
    expect(isAllowed("https://docs.example.com/guide/intro", policy)).toBe(true)
    expect(isAllowed("https://example.com/", policy)).toBe(false)
  })

  test("deny wins over allow", () => {
    const policy = { allow: ["https://example.com/*"], deny: ["https://example.com/admin*"] }
    expect(isAllowed("https://example.com/page", policy)).toBe(true)
    expect(isAllowed("https://example.com/admin/settings", policy)).toBe(false)
  })

  test("deny alone blocks only matches", () => {
    const policy = { deny: ["*://evil.com/*"] }
    expect(isAllowed("https://evil.com/x", policy)).toBe(false)
    expect(isAllowed("http://evil.com/x", policy)).toBe(false)
    expect(isAllowed("https://example.com/x", policy)).toBe(true)
  })

  test("rules match the URL without its fragment", () => {
    const policy = { allow: ["https://example.com/exact"] }
    expect(isAllowed("https://example.com/exact#section", policy)).toBe(true)
    expect(isAllowed("https://example.com/other#section", policy)).toBe(false)
  })

  test("exact rules need the full URL", () => {
    const policy = { deny: ["https://example.com/private"] }
    expect(isAllowed("https://example.com/private", policy)).toBe(false)
    expect(isAllowed("https://example.com/private/sub", policy)).toBe(true)
  })
})
