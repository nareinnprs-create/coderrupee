import { describe, expect, test } from "bun:test"
import { validateSelector, validateUrl } from "../../src/tool/webbrowser"

describe("webbrowser URL validation", () => {
  test("accepts http and https and strips the fragment", () => {
    expect(validateUrl("https://example.com/page#anchor")).toBe("https://example.com/page")
    expect(validateUrl("http://example.com/")).toBe("http://example.com/")
    expect(validateUrl("  https://example.com  ")).toBe("https://example.com")
  })

  test("rejects non-http schemes", () => {
    expect(() => validateUrl("ftp://example.com")).toThrow(/http/)
    expect(() => validateUrl("file:///etc/passwd")).toThrow(/http/)
    expect(() => validateUrl("javascript:alert(1)")).toThrow(/http/)
  })

  test("rejects garbage and embedded credentials", () => {
    expect(() => validateUrl("not a url")).toThrow()
    expect(() => validateUrl("https://user:pass@example.com")).toThrow(/credentials/)
    expect(() => validateUrl("https://user@example.com")).toThrow(/credentials/)
  })
})

describe("webbrowser selector validation", () => {
  test("accepts ordinary CSS selectors", () => {
    expect(validateSelector("button.submit")).toBe("button.submit")
    expect(validateSelector("  #login-form  ")).toBe("#login-form")
    expect(validateSelector('input[name="email"]')).toBe('input[name="email"]')
  })

  test("rejects empty and oversized selectors", () => {
    expect(() => validateSelector("   ")).toThrow(/non-empty/)
    expect(() => validateSelector("x".repeat(1025))).toThrow(/too long/)
    expect(validateSelector("x".repeat(1024))).toHaveLength(1024)
  })
})
