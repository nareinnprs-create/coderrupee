import { describe, expect, test } from "bun:test"
import path from "node:path"

const template = await Bun.file(path.join(import.meta.dir, "../../src/command/template/second-opinion.txt")).text()

describe("command.second-opinion template", () => {
  test("takes the question as $ARGUMENTS", () => {
    expect(template).toContain("$ARGUMENTS")
  })

  test("demands independence and criticism, not agreement", () => {
    expect(template).toContain("independently")
    expect(template).toContain("critically")
    expect(template).toContain("What a first answer might miss")
  })

  test("allows the critical fallback to conclude the obvious answer holds", () => {
    expect(template).toContain("the straightforward answer holds")
  })
})
