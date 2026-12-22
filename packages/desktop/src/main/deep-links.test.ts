import { describe, expect, test } from "bun:test"
import { normalizeDeepLink, parseDeepLinksFromArgv } from "./deep-links"

describe("parseDeepLinksFromArgv", () => {
  test("extracts coderrupee:// urls from a cold-start argv", () => {
    expect(
      parseDeepLinksFromArgv([
        "C:\\app\\CoderRupee.exe",
        "--allow-file-access-from-files",
        "coderrupee://server/add?url=https%3A%2F%2Fexample.com",
      ]),
    ).toEqual(["coderrupee://server/add?url=https%3A%2F%2Fexample.com"])
  })

  test("accepts opencode:// as an alias and keeps path and query", () => {
    expect(
      parseDeepLinksFromArgv([
        "C:\\app\\CoderRupee.exe",
        "opencode://open-project?directory=C%3A%5Cwork%2Fapp",
        "opencode://new-session?directory=%2Ftmp&prompt=hello%20world",
        "opencode://session?directory=%2Ftmp&id=ses_123",
      ]),
    ).toEqual([
      "coderrupee://open-project?directory=C%3A%5Cwork%2Fapp",
      "coderrupee://new-session?directory=%2Ftmp&prompt=hello%20world",
      "coderrupee://session?directory=%2Ftmp&id=ses_123",
    ])
  })

  test("keeps the relative order of multiple urls", () => {
    expect(parseDeepLinksFromArgv(["coderrupee://a", "opencode://b", "x", "coderrupee://c"])).toEqual([
      "coderrupee://a",
      "coderrupee://b",
      "coderrupee://c",
    ])
  })

  test("returns empty for a plain launch", () => {
    expect(parseDeepLinksFromArgv(["C:\\app\\CoderRupee.exe"])).toEqual([])
    expect(parseDeepLinksFromArgv([])).toEqual([])
  })

  test("ignores lookalike schemes and case variants", () => {
    expect(
      parseDeepLinksFromArgv(["CODERRUPEE://server", "opencode:/path", "xcoderrupee://x", "xopencode://x"]),
    ).toEqual([])
  })

  test("normalizeDeepLink returns undefined for unrelated input", () => {
    expect(normalizeDeepLink("https://example.com")).toBeUndefined()
    expect(normalizeDeepLink("opencode://session?id=1")).toBe("coderrupee://session?id=1")
  })
})
