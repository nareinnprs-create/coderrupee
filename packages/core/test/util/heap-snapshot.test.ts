import { describe, expect, test } from "bun:test"
import fs from "fs/promises"
import os from "os"
import path from "path"
import { Effect } from "effect"
import { HeapSnapshot } from "@coderrupee/core/util/heap-snapshot"

describe("HeapSnapshot.write", () => {
  test("writes an owner-only .heapsnapshot file and returns its path and pid", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "heap-snapshot-test-"))
    try {
      const result = await Effect.runPromise(HeapSnapshot.write(dir))
      expect(result.pid).toBe(process.pid)
      expect(path.dirname(result.path)).toBe(dir)
      expect(path.basename(result.path)).toMatch(/^heap-\d+-\d{4}-\d{2}-\d{2}T\d{9}Z\.heapsnapshot$/)
      const stat = await fs.stat(result.path)
      expect(stat.size).toBeGreaterThan(0)
      if (process.platform !== "win32") {
        // 0o600 owner-only file
        expect(stat.mode & 0o777).toBe(0o600)
      }
    } finally {
      await fs.rm(dir, { recursive: true, force: true })
    }
  })

  test("creates the target directory when missing", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "heap-snapshot-test-"))
    try {
      const dir = path.join(root, "nested", "log")
      const result = await Effect.runPromise(HeapSnapshot.write(dir))
      const stat = await fs.stat(result.path)
      expect(stat.isFile()).toBe(true)
    } finally {
      await fs.rm(root, { recursive: true, force: true })
    }
  })
})
