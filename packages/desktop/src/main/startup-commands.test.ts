import { describe, expect, test } from "bun:test"
import { parseStartupActions, parseStartupMenuCommands } from "./startup-commands"

describe("parseStartupMenuCommands", () => {
  test("maps the cold-start new-session flag to the session.new menu command", () => {
    expect(parseStartupMenuCommands(["C:\\app\\CoderRupee.exe", "--new-session"])).toEqual(["session.new"])
  })

  test("maps the settings and open-project flags to renderer menu commands", () => {
    expect(parseStartupMenuCommands(["CoderRupee.exe", "--settings"])).toEqual(["settings.open"])
    expect(parseStartupMenuCommands(["CoderRupee.exe", "--open-project"])).toEqual(["project.select"])
  })

  test("ignores a plain launch and lookalike flags", () => {
    expect(parseStartupMenuCommands(["CoderRupee.exe"])).toEqual([])
    expect(parseStartupMenuCommands(["CoderRupee.exe", "--new-session=1", "new-session"])).toEqual([])
    expect(parseStartupMenuCommands([])).toEqual([])
  })
})

describe("parseStartupActions", () => {
  test("splits jump list tasks into commands, new-window, and quit", () => {
    expect(parseStartupActions(["CoderRupee.exe", "--new-window"])).toEqual({
      commands: [],
      newWindow: true,
      quit: false,
    })
    expect(parseStartupActions(["CoderRupee.exe", "--quit"])).toEqual({
      commands: [],
      newWindow: false,
      quit: true,
    })
    expect(parseStartupActions(["CoderRupee.exe", "--new-session", "--settings", "--new-window"])).toEqual({
      commands: ["session.new", "settings.open"],
      newWindow: true,
      quit: false,
    })
  })
})
