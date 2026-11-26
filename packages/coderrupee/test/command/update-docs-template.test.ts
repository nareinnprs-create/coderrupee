import { describe, expect, test } from "bun:test"
import path from "node:path"

const template = await Bun.file(path.join(import.meta.dir, "../../src/command/template/update-docs.txt")).text()

describe("command.update-docs template", () => {
  test("inlines the release-to-head commit log and working tree status", () => {
    expect(template).toContain("!`git describe --tags --abbrev=0`")
    expect(template).toContain("!`git log --oneline --no-decorate -50`")
    expect(template).toContain("!`git status --short`")
  })

  test("bounds the change scope to what the diff justifies", () => {
    expect(template).toContain("Update ONLY what the changes justify")
    expect(template).toContain("Do not touch code, tests, or tool-generated changelogs")
  })

  test("opens the PR with coderrupee pr and tolerates missing tooling", () => {
    expect(template).toContain("coderrupee pr")
    expect(template).toContain("skip the PR step and say so")
    expect(template).toContain("If the docs already match, change nothing")
  })
})
