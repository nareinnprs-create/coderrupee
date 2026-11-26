import { describe, expect, test } from "bun:test"
import { SessionSecrets } from "../../src/session/secrets"

describe("secret scanner", () => {
  test("detects the documented token shapes", () => {
    const findings = SessionSecrets.scan(
      [
        "key sk-proj-abc123def456ghi789jkl012 here",
        "anthropic sk-ant-api03-abcdefghij1234567890",
        "google AIzaSyA1234567890abcdefghijklmnopqrstu",
        "github ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ123456",
        "fine-grained github_pat_XXXXYYYYZZZZ11112222",
        "aws AKIAIOSFODNN7EXAMPLE",
        "slack xoxb-123456789012-abcdef",
        "gitlab glpat-abcdefghijklmnopqrst",
        "auth Bearer eyJhbGciOiJIUzI1NiJ9.e2e.e3e",
        "-----BEGIN RSA PRIVATE KEY-----",
      ].join("\n"),
    )
    const types = findings.map((f) => f.type)
    expect(types).toContain("openai-key")
    expect(types).toContain("anthropic-key")
    expect(types).toContain("google-api-key")
    expect(types).toContain("github-token")
    expect(types).toContain("aws-access-key")
    expect(types).toContain("slack-token")
    expect(types).toContain("gitlab-token")
    expect(types).toContain("bearer-token")
    expect(types).toContain("private-key")
  })

  test("classifies anthropic keys before the generic sk- prefix", () => {
    const findings = SessionSecrets.scan("sk-ant-api03-abcdefghij1234567890")
    expect(findings).toHaveLength(1)
    expect(findings[0].type).toBe("anthropic-key")
  })

  test("ignores ordinary text and short lookalikes", () => {
    expect(SessionSecrets.scan("this task sk-1 is about risk-taking")).toHaveLength(0)
    expect(SessionSecrets.scan("Bearer of good news")).toHaveLength(0)
    expect(SessionSecrets.scan("AKIA is the aws prefix")).toHaveLength(0)
  })

  test("redact replaces every match with a typed marker", () => {
    const { text, findings } = SessionSecrets.redact(
      "use AKIAIOSFODNN7EXAMPLE or ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ123456",
    )
    expect(text).toBe("use [REDACTED aws-access-key] or [REDACTED github-token]")
    expect(findings.map((f) => f.type)).toEqual(["aws-access-key", "github-token"])
    expect(text).not.toContain("AKIA")
  })

  test("redact leaves clean text untouched", () => {
    const clean = "fix the login bug and ship it"
    expect(SessionSecrets.redact(clean)).toEqual({ text: clean, findings: [] })
  })
})

describe("secret store helpers", () => {
  test("digest is stable and short", () => {
    expect(SessionSecrets.digest("abc")).toBe(SessionSecrets.digest("abc"))
    expect(SessionSecrets.digest("abc")).not.toBe(SessionSecrets.digest("abd"))
    expect(SessionSecrets.digest("abc")).toHaveLength(16)
  })
})
