import { describe, expect, test } from "bun:test"
import { accountFor, Credentials, normalizeDomain } from "../src/credentials"

describe("credential domain normalisation", () => {
  test("lowercases the host and strips scheme, path, and query", () => {
    expect(normalizeDomain("Example.com")).toBe("example.com")
    expect(normalizeDomain("https://Example.com/Some/Path?x=1")).toBe("example.com")
    expect(normalizeDomain("http://EXAMPLE.com")).toBe("example.com")
  })

  test("strips URL credentials and whitespace", () => {
    expect(normalizeDomain("  https://user:pass@example.com  ")).toBe("example.com")
    expect(normalizeDomain("user@example.com")).toBe("example.com")
  })

  test("strips default ports but keeps non-default ones", () => {
    expect(normalizeDomain("https://example.com:443")).toBe("example.com")
    expect(normalizeDomain("http://example.com:80")).toBe("example.com")
    expect(normalizeDomain("https://example.com:8443")).toBe("example.com:8443")
    expect(normalizeDomain("example.com:3000")).toBe("example.com:3000")
  })

  test("strips a leading www. and trailing dots", () => {
    expect(normalizeDomain("https://www.Example.com")).toBe("example.com")
    expect(normalizeDomain("www.example.com")).toBe("example.com")
    expect(normalizeDomain("example.com.")).toBe("example.com")
  })

  test("keeps subdomains and inner dots", () => {
    expect(normalizeDomain("docs.internal.example.com")).toBe("docs.internal.example.com")
    expect(normalizeDomain("wwwexample.com")).toBe("wwwexample.com")
  })

  test("accounts map equivalent spellings of one domain to the same key", () => {
    expect(accountFor("https://WWW.Example.com/path")).toBe(accountFor("example.com"))
    expect(accountFor("Example.com")).toBe("web:example.com")
    expect(Credentials.accountFor("example.com")).toBe(accountFor("example.com"))
  })

  test("rejects non-host input", () => {
    expect(() => normalizeDomain("not a domain")).toThrow()
  })
})
