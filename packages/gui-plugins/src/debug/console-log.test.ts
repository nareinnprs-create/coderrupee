import { describe, expect, test } from "bun:test"
import { appendConsoleEntry, captureConsole, formatConsoleArgs, type ConsoleArg, type ConsoleEntry } from "./console-log"

describe("formatConsoleArgs", () => {
  test("joins strings and renders structured values", () => {
    expect(formatConsoleArgs(["hello", 2, true, null])).toBe("hello 2 true null")
    expect(formatConsoleArgs([{ ok: true }])).toBe('{"ok":true}')
    expect(formatConsoleArgs([new Error("boom")])).toBe("Error: boom")
  })
})

describe("appendConsoleEntry", () => {
  test("keeps only the newest entries and ignores duplicate ids", () => {
    const entry = (id: number): ConsoleEntry => ({ id, time: id, level: "log", text: String(id) })
    const list = [entry(1), entry(2), entry(3)]

    expect(appendConsoleEntry(list, entry(2), 2)).toBe(list)
    expect(appendConsoleEntry(list, entry(4), 2).map((item) => item.id)).toEqual([3, 4])
  })
})

describe("captureConsole", () => {
  test("reports calls and restores only its own wrappers", () => {
    const calls: string[] = []
    const record = (level: string) => (...args: ConsoleArg[]) => {
      calls.push(`${level}:${formatConsoleArgs(args)}`)
    }
    const target = {
      log: record("log"),
      info: record("info"),
      warn: record("warn"),
      error: record("error"),
      debug: record("debug"),
    }
    const entries: string[] = []
    const restore = captureConsole(target, (level, args) => entries.push(`${level}:${formatConsoleArgs(args)}`))

    target.log("one", 2)
    expect(entries).toEqual(["log:one 2"])
    expect(calls).toEqual(["log:one 2"])

    restore()
    target.log("after")
    expect(entries).toEqual(["log:one 2"])
    expect(calls).toEqual(["log:one 2", "log:after"])
  })
})
