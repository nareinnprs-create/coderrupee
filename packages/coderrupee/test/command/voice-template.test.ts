import { describe, expect, test } from "bun:test"
import path from "node:path"

const template = await Bun.file(path.join(import.meta.dir, "../../src/command/template/voice.txt")).text()

describe("command.voice template", () => {
  test("runs the local CLI on the file from the arguments", () => {
    expect(template).toContain("coderrupee voice $ARGUMENTS")
    expect(template).toContain("2>&1")
  })

  test("treats the transcript as the prompt and reports failures", () => {
    expect(template).toContain("Treat it as the user's prompt")
    expect(template).toContain("report that error verbatim")
  })
})
