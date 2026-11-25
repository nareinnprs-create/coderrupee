import { describe, expect, test } from "bun:test"
import { Crash } from "@coderrupee/core/crash"

const home = "C:\\Users\\manag"
const env = { OPENAI_API_KEY: "sk-live-1234567890", PATH: "/usr/bin" }

describe("crash redaction", () => {
  test("strips home paths from every platform", () => {
    const text = [
      "at C:\\Users\\manag\\project\\file.ts:3:1",
      "at /home/manag/project/file.ts:3:1",
      "at /Users/other/project/file.ts:3:1",
    ].join("\n")
    const result = Crash.redact(text, { home, env })
    expect(result).not.toContain("manag")
    expect(result).not.toContain("other")
    expect(result).toContain("file.ts:3:1")
  })

  test("blanks env and .env assignments", () => {
    const result = Crash.redact("OPENAI_API_KEY=sk-live-1234567890\nPATH=/usr/bin", { home, env })
    expect(result).toBe("OPENAI_API_KEY=<redacted>\nPATH=<redacted>")
  })

  test("replaces secret environment values by name", () => {
    const result = Crash.redact("request failed with sk-live-1234567890", { home, env })
    expect(result).toBe("request failed with <redacted:OPENAI_API_KEY>")
  })

  test("keeps ordinary stack text", () => {
    const text = "TypeError: cannot read property\n    at run (src/main/index.ts:10:3)"
    expect(Crash.redact(text, { home, env })).toBe(text)
  })
})
