import { describe, expect, test } from "bun:test"
import path from "node:path"

const template = await Bun.file(path.join(import.meta.dir, "../../src/command/template/review.txt")).text()

describe("command.review template", () => {
  test("covers the inputs the command advertises", () => {
    expect(template).toContain("git diff")
    expect(template).toContain("git show")
    expect(template).toContain("gh pr diff")
  })

  test("asks for severity and certainty rather than volume", () => {
    expect(template).toContain("severity")
    expect(template).toContain("Be certain")
  })

  test("keeps auto-fix opt-in and hands the gate to the project", () => {
    expect(template).toContain("Auto-fix is opt-in")
    expect(template).toContain("coderrupee verify")
  })
})
