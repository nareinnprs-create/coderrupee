import { describe, expect, test } from "bun:test"
import { isNewerVersion, normalizeVersion } from "./version"

describe("isNewerVersion", () => {
  test("accepts only strictly newer semver versions", () => {
    expect(isNewerVersion("2.6.8", "2.6.7")).toBe(true)
    expect(isNewerVersion("v2.6.7", "2.6.6")).toBe(true)
    expect(isNewerVersion("2.10.0", "2.9.9")).toBe(true)
    expect(isNewerVersion("2.6.7", "2.6.7")).toBe(false)
    expect(isNewerVersion("1.2.4", "2.0.0")).toBe(false)
    expect(isNewerVersion("1.2.4", "2.6.7")).toBe(false)
  })

  test("rejects invalid or missing versions instead of offering them", () => {
    expect(isNewerVersion(undefined, "2.6.7")).toBe(false)
    expect(isNewerVersion("", "2.6.7")).toBe(false)
    expect(isNewerVersion("latest", "2.6.7")).toBe(false)
    expect(isNewerVersion("2.6.8", "not-a-version")).toBe(false)
  })

  test("normalizes a leading v", () => {
    expect(normalizeVersion(" v2.6.7 ")).toBe("2.6.7")
    expect(normalizeVersion(undefined)).toBeUndefined()
  })
})
