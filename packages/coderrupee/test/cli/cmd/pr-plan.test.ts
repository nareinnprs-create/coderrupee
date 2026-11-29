import { describe, expect, test } from "bun:test"
import { PrPlan } from "@/cli/cmd/pr/plan"

describe("PR branch names", () => {
  test("slugifies a session title", () => {
    expect(PrPlan.branchName("Fix Scroll State on Resume")).toBe("fix-scroll-state-on-resume")
  })

  test("strips punctuation and trims separators", () => {
    expect(PrPlan.branchName("  feat(api): add /v2 routes!  ")).toBe("feat-api-add-v2-routes")
  })

  test("falls back when the title has no usable characters", () => {
    expect(PrPlan.branchName("!!!")).toBe("coderrupee-session")
    expect(PrPlan.branchName("")).toBe("coderrupee-session")
  })

  test("caps the name at 50 characters without a trailing hyphen", () => {
    const name = PrPlan.branchName("a".repeat(30) + " " + "b".repeat(30))
    expect(name.length).toBeLessThanOrEqual(50)
    expect(name.endsWith("-")).toBe(false)
  })
})

describe("commit messages", () => {
  test("uses the session title as the subject and the diffstat as the body", () => {
    expect(PrPlan.commitMessage("Add retry logic", { files: 3, additions: 42, deletions: 7 })).toBe(
      "Add retry logic\n\n3 files changed, +42 -7",
    )
  })

  test("uses the singular for one file", () => {
    expect(PrPlan.commitMessage("Fix typo", { files: 1, additions: 1, deletions: 1 })).toBe(
      "Fix typo\n\n1 file changed, +1 -1",
    )
  })

  test("falls back when the title is empty", () => {
    expect(PrPlan.commitMessage("   ", { files: 0, additions: 0, deletions: 0 })).toBe(
      "Session changes\n\n0 files changed, +0 -0",
    )
  })

  test("caps the subject at 72 characters", () => {
    const subject = PrPlan.commitMessage("x".repeat(100), { files: 1, additions: 1, deletions: 0 }).split("\n")[0]
    expect(subject.length).toBe(72)
  })
})

describe("PR bodies", () => {
  test("links the shared session and summarizes the diff", () => {
    const body = PrPlan.prBody({
      title: "Add retry logic",
      stats: { files: 2, additions: 10, deletions: 3 },
      session: { id: "ses_123", url: "https://opncd.ai/s/abc" },
    })
    expect(body).toContain("## Summary")
    expect(body).toContain("Add retry logic")
    expect(body).toContain("2 files changed, +10 -3")
    expect(body).toContain("[ses_123](https://opncd.ai/s/abc)")
  })

  test("falls back to the session id when the session is not shared", () => {
    const body = PrPlan.prBody({
      title: "Add retry logic",
      stats: { files: 1, additions: 1, deletions: 0 },
      session: { id: "ses_123" },
    })
    expect(body).toContain("`ses_123`")
    expect(body).not.toContain("](")
  })
})
