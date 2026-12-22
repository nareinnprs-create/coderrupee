import { afterEach, describe, expect, test } from "bun:test"
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { checkPackagedAsar, findSourceMaps, listAsarEntries } from "./check-package"
import { cleanStaleDistInstallers, cliVersionFromBinary, distCliBinaryPath } from "./utils"
import { verifyBuiltChannel } from "./verify-build"

const roots: string[] = []
function tempRoot() {
  const root = mkdtempSync(join(tmpdir(), "coderrupee-scripts-"))
  roots.push(root)
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe("verifyBuiltChannel", () => {
  function writeMain(root: string, content: string) {
    mkdirSync(join(root, "main"), { recursive: true })
    writeFileSync(join(root, "main", "index.js"), content)
  }

  test("accepts prod unsigned builds and rejects dev or signed-mismatched output", () => {
    const root = tempRoot()
    writeMain(root, 'const raw = "prod";\nconst UNSIGNED_BUILD = true;\n')
    expect(verifyBuiltChannel({ outDir: root, channel: "prod", unsigned: true })).toBe(true)

    writeMain(root, 'const raw = "dev";\nconst UNSIGNED_BUILD = true;\n')
    expect(() => verifyBuiltChannel({ outDir: root, channel: "prod", unsigned: true })).toThrow(
      "CODERRUPEE_CHANNEL=prod",
    )

    writeMain(root, 'const raw = "prod";\n')
    expect(() => verifyBuiltChannel({ outDir: root, channel: "prod", unsigned: true })).toThrow(
      "CODERRUPEE_UNSIGNED=1",
    )
    expect(verifyBuiltChannel({ outDir: root, channel: "prod", unsigned: false })).toBe(true)

    writeMain(root, 'const raw = "prod";\nconst UNSIGNED_BUILD = true;\n')
    expect(() => verifyBuiltChannel({ outDir: root, channel: "prod", unsigned: false })).toThrow(
      "built as unsigned",
    )
  })
})

describe("package asar check", () => {
  function fakeAsar(root: string, entries: Record<string, string>) {
    const files: Record<string, unknown> = {}
    for (const [entry, content] of Object.entries(entries)) {
      const parts = entry.split("/")
      let node = files
      for (const part of parts.slice(0, -1)) {
        node[part] ??= { files: {} }
        node = (node[part] as { files: Record<string, unknown> }).files
      }
      node[parts.at(-1)!] = { size: content.length }
    }
    const json = Buffer.from(JSON.stringify({ files }))
    const header = Buffer.alloc(16)
    header.writeUInt32LE(4, 0)
    header.writeUInt32LE(4 + json.length, 4)
    header.writeUInt32LE(4 + json.length, 8)
    header.writeUInt32LE(json.length, 12)
    const path = join(root, "app.asar")
    writeFileSync(path, Buffer.concat([header, json]))
    return path
  }

  test("lists asar entries and rejects archives that ship source maps", () => {
    const root = tempRoot()
    const clean = fakeAsar(root, { "out/main/index.js": "code", "package.json": "{}" })
    expect(listAsarEntries(clean).sort()).toEqual(["out/main/index.js", "package.json"])
    expect(checkPackagedAsar(clean)).toEqual({ entries: 2, maps: 0 })

    const dirtyRoot = tempRoot()
    const dirty = fakeAsar(dirtyRoot, { "out/main/index.js": "code", "out/main/index.js.map": "map" })
    expect(findSourceMaps(listAsarEntries(dirty))).toEqual(["out/main/index.js.map"])
    expect(() => checkPackagedAsar(dirty)).toThrow("source map")
  })
})

describe("internal packaging entrypoint", () => {
  test("bakes prod/unsigned before electron-vite build and verifies the output before electron-builder", async () => {
    const source = await Bun.file("scripts/package-unsigned.ts").text()
    const pkg = await Bun.file("package.json").json()

    expect(pkg.scripts["package:internal:win"]).toBe("bun ./scripts/package-unsigned.ts --win")
    expect(source).toContain('process.env.CODERRUPEE_CHANNEL = "prod"')
    expect(source).toContain('process.env.CODERRUPEE_UNSIGNED = "1"')
    expect(source).toContain("process.env.CODERRUPEE_VERSION ??= pkg.version")

    const prebuild = source.indexOf("bun ./scripts/prebuild.ts")
    const viteBuild = source.indexOf("bun x electron-vite build")
    const verify = source.indexOf("verifyBuiltChannel(")
    const builder = source.indexOf("bun x electron-builder")
    expect(prebuild).toBeGreaterThan(-1)
    expect(viteBuild).toBeGreaterThan(prebuild)
    expect(verify).toBeGreaterThan(viteBuild)
    expect(builder).toBeGreaterThan(verify)
    expect(source).toContain('rmSync(join(packageDir, "out")')
    expect(source).toContain("checkPackagedAsar")
  })

  test("prebuild fails prod packaging without a local CLI and syncs its version", async () => {
    const source = await Bun.file("scripts/prebuild.ts").text()
    const utils = await Bun.file("scripts/utils.ts").text()
    expect(source).toContain("syncLocalCliToResources(channel)")
    expect(source).toContain("process.env.CODERRUPEE_VERSION ??=")
    expect(utils).toContain("throw new Error(")
    expect(utils).toContain("resources/coderrupee-cli.version")
    expect(utils).toContain("distCliBinaryPath")
    expect(utils).toContain("CLI_VERSION_FILE")
  })
})

describe("packaging helpers", () => {
  test("removes stale legacy installers from dist and keeps current artifacts", async () => {
    const root = tempRoot()
    for (const name of [
      "@coderrupeedesktop Setup 1.18.29.exe",
      "@coderrupeedesktop Setup 1.18.29.exe.blockmap",
      "CoderRupee Setup 2.0.0.exe",
      "coderrupee-desktop-win-x64.exe",
      "latest.yml",
    ]) {
      writeFileSync(join(root, name), "x")
    }

    const removed = await cleanStaleDistInstallers(root)
    expect(removed.sort()).toEqual([
      "@coderrupeedesktop Setup 1.18.29.exe",
      "@coderrupeedesktop Setup 1.18.29.exe.blockmap",
      "CoderRupee Setup 2.0.0.exe",
    ])
    expect(readdirSync(root).sort()).toEqual(["coderrupee-desktop-win-x64.exe", "latest.yml"])
    expect(existsSync(join(root, "@coderrupeedesktop Setup 1.18.29.exe"))).toBe(false)
    expect(await cleanStaleDistInstallers(join(root, "missing"))).toEqual([])
  })

  test("resolves the local dist CLI path and falls back to its package.json version", () => {
    expect(distCliBinaryPath("win32", "x64")).toBe("../coderrupee/dist/coderrupee-windows-x64/bin/coderrupee.exe")
    expect(distCliBinaryPath("linux", "arm64")).toBe("../coderrupee/dist/coderrupee-linux-arm64/bin/coderrupee")

    const root = tempRoot()
    const bin = join(root, "dist", "coderrupee-windows-x64", "bin")
    mkdirSync(bin, { recursive: true })
    writeFileSync(join(root, "dist", "coderrupee-windows-x64", "package.json"), JSON.stringify({ version: "2.6.7" }))
    const fakeBinary = join(bin, "coderrupee.exe")
    writeFileSync(fakeBinary, "not an executable")
    expect(cliVersionFromBinary(fakeBinary)).toBe("2.6.7")
  })
})
