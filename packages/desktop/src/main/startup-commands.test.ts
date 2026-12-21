import { describe, expect, test } from "bun:test"
import { parseStartupMenuCommands } from "./startup-commands"

describe("parseStartupMenuCommands", () => {
  test("maps the cold-start new-session flag to the session.new menu command", () => {
    expect(parseStartupMenuCommands(["C:\\app\\CoderRupee.exe", "--new-session"])).toEqual(["session.new"])
  })

  test("ignores a plain launch and lookalike flags", () => {
    expect(parseStartupMenuCommands(["CoderRupee.exe"])).toEqual([])
    expect(parseStartupMenuCommands(["CoderRupee.exe", "--new-session=1", "new-session"])).toEqual([])
    expect(parseStartupMenuCommands([])).toEqual([])
  })
})
