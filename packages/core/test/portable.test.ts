import { afterEach, describe, expect, test } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { Portable } from "@coderrupee/core/portable"

const fallback = {
  data: "/platform/data/coderrupee",
  cache: "/platform/cache/coderrupee",
  config: "/platform/config/coderrupee",
  state: "/platform/state/coderrupee",
  tmp: "/platform/tmp/coderrupee",
}

const roots: string[] = []

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe("portable roots", () => {
  test("keeps platform roots when CODERRUPEE_HOME is unset", () => {
    expect(Portable.resolve({ fallback })).toEqual(fallback)
    expect(Portable.resolve({ root: "", fallback })).toEqual(fallback)
  })

  test("puts every root under CODERRUPEE_HOME", () => {
    expect(Portable.resolve({ root: "/portable/coderrupee", fallback })).toEqual({
      data: path.join("/portable/coderrupee", "data"),
      cache: path.join("/portable/coderrupee", "cache"),
      config: path.join("/portable/coderrupee", "config"),
      state: path.join("/portable/coderrupee", "state"),
      tmp: path.join("/portable/coderrupee", "tmp"),
    })
  })

  test("global paths honour CODERRUPEE_HOME", () => {
    const root = mkdtempSync(path.join(tmpdir(), "coderrupee-portable-"))
    roots.push(root)
    const script = 'import { Global } from "@coderrupee/core/global"; console.log(JSON.stringify(Global.Path))'
    const proc = Bun.spawnSync(["bun", "-e", script], {
      cwd: path.join(import.meta.dir, ".."),
      env: { ...process.env, CODERRUPEE_HOME: root },
    })

    expect(proc.exitCode).toBe(0)
    const resolved = JSON.parse(proc.stdout.toString())
    expect(resolved.data).toBe(path.join(root, "data"))
    expect(resolved.cache).toBe(path.join(root, "cache"))
    expect(resolved.config).toBe(path.join(root, "config"))
    expect(resolved.state).toBe(path.join(root, "state"))
  })
})
