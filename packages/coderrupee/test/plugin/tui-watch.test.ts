import { describe, expect, test } from "bun:test"
import path from "path"
import { mkdtemp, rm, writeFile } from "fs/promises"
import { tmpdir } from "os"
import { createSourceWatcher, freshSpecifier } from "../../src/plugin/tui/watch"

async function withTempDir() {
  const dir = await mkdtemp(path.join(tmpdir(), "tui-watch-"))
  const dispose = () => rm(dir, { recursive: true, force: true })
  return { dir, dispose }
}

describe("freshSpecifier", () => {
  test("busts the cache with the mtime", () => {
    expect(freshSpecifier("/project/plugins/tui/mine.ts", 123)).toBe("/project/plugins/tui/mine.ts?mtime=123")
  })
})

describe("createSourceWatcher", () => {
  test("fires when the watched file changes", async () => {
    const { dir, dispose } = await withTempDir()
    const file = path.join(dir, "plugin.ts")
    await writeFile(file, "export const v = 1")
    let release: () => void = () => {}
    const changed = new Promise<void>((resolve) => {
      release = resolve
    })
    let calls = 0
    const watcher = createSourceWatcher(() => {
      calls += 1
      release()
    })
    watcher.add(file)
    // Give the watcher a moment to arm on the directory.
    await new Promise((resolve) => setTimeout(resolve, 150))
    await writeFile(file, "export const v = 2")
    await Promise.race([
      changed,
      new Promise((resolve) => setTimeout(resolve, 5000)),
    ])
    watcher.dispose()
    expect(calls).toBeGreaterThan(0)
    await dispose()
  })

  test("stays quiet for unrelated files in the same directory", async () => {
    const { dir, dispose } = await withTempDir()
    const file = path.join(dir, "plugin.ts")
    const other = path.join(dir, "unrelated.ts")
    await writeFile(file, "a")
    await writeFile(other, "a")
    let calls = 0
    const watcher = createSourceWatcher(() => {
      calls += 1
    })
    watcher.add(file)
    await new Promise((resolve) => setTimeout(resolve, 150))
    await writeFile(other, "b")
    await new Promise((resolve) => setTimeout(resolve, 400))
    watcher.dispose()
    expect(calls).toBe(0)
    await dispose()
  })
})

