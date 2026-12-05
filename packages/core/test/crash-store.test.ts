import { describe, expect, test } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { Crash } from "@coderrupee/core/crash"

const report = (message: string): Crash.Report => ({
  kind: "sidecar.uncaughtException",
  message,
  at: new Date(0).toISOString(),
  app_version: "2.0.0",
  platform: process.platform,
})

describe("crash store", () => {
  test("keeps the newest reports and returns them newest first", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "crash-store-"))
    const file = path.join(dir, "crashes.jsonl")
    try {
      Crash.record(report("first"), file)
      Crash.record(report("second"), file)

      expect(Crash.list(10, file).map((item) => item.message)).toEqual(["second", "first"])
      expect(Crash.list(1, file).map((item) => item.message)).toEqual(["second"])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test("returns an empty list when nothing was recorded", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "crash-store-"))
    try {
      expect(Crash.list(10, path.join(dir, "missing.jsonl"))).toEqual([])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test("redacts secrets and home paths before writing", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "crash-store-"))
    const file = path.join(dir, "crashes.jsonl")
    try {
      const secret = "sk_live_0123456789abcdef"
      const home = process.env.USERPROFILE ?? process.env.HOME ?? ""
      process.env.CODERRUPEE_TEST_SECRET = secret
      Crash.record({ ...report(`token ${secret} at ${home}\\project`), stack: `at ${home}\\app.js:1` }, file)
      const [stored] = Crash.list(1, file)
      expect(stored?.message).not.toContain(secret)
      if (home) expect(stored?.message).not.toContain(home)
    } finally {
      delete process.env.CODERRUPEE_TEST_SECRET
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
