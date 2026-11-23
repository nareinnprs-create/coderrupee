import { describe, expect, test } from "bun:test"
import { rtkBinary, wrapCommand } from "../../src/tool/rtk"

const noPath = () => undefined

describe("rtkBinary", () => {
  test("stays off unless enabled", () => {
    expect(rtkBinary({ enabled: false, which: () => "/usr/bin/rtk" })).toBeUndefined()
    expect(rtkBinary({ enabled: false, binary: "rtk" })).toBeUndefined()
  })

  test("prefers the configured binary and falls back to PATH", () => {
    expect(rtkBinary({ enabled: true, binary: "/opt/rtk", which: noPath })).toBe("/opt/rtk")
    expect(rtkBinary({ enabled: true, which: () => "/usr/bin/rtk" })).toBe("rtk")
    expect(rtkBinary({ enabled: true, which: noPath })).toBeUndefined()
  })

  test("refuses a path with whitespace instead of mis-quoting it", () => {
    expect(rtkBinary({ enabled: true, binary: "C:/Program Files/rtk.exe", which: noPath })).toBeUndefined()
  })
})

describe("wrapCommand", () => {
  test("passes the command through when RTK is unavailable", () => {
    expect(wrapCommand("git status", undefined)).toBe("git status")
  })

  test("wraps a single plain command", () => {
    expect(wrapCommand("git status", "rtk")).toBe("rtk git status")
    expect(wrapCommand("  npm test  ", "rtk")).toBe("rtk npm test")
  })

  test("never wraps shell syntax, which would change what runs", () => {
    for (const command of [
      "git status | head",
      "npm test && npm run lint",
      "cat a > b",
      "echo $(date)",
      "ls; pwd",
      "FOO=1 npm test",
    ]) {
      expect(wrapCommand(command, "rtk")).toBe(command)
    }
  })
})
