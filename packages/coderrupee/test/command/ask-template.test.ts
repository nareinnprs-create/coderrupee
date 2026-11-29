import { describe, expect, test } from "bun:test"
import path from "node:path"

const template = await Bun.file(path.join(import.meta.dir, "../../src/command/template/ask.txt")).text()

describe("command.ask template", () => {
  test("requires a citation for every claim", () => {
    expect(template).toContain("path/to/file.ts:LINE")
    expect(template).toContain("A claim without a citation is a guess")
  })

  test("stays read-only and refuses to answer from outside the repo", () => {
    expect(template).toContain("Do not modify files")
    expect(template).toContain("not in this repository")
  })

  test("searches before it reads", () => {
    expect(template).toContain("grep")
    expect(template).toContain("glob")
  })
})
