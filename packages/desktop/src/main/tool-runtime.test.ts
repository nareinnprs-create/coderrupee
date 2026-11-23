import { afterEach, describe, expect, test } from "bun:test"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  compareVersions,
  installTool,
  parseManifest,
  rollbackTool,
  selectUpdate,
  sha256,
  toolPath,
  type ManifestTool,
} from "./tool-runtime"

const roots: string[] = []

async function root() {
  const dir = await mkdtemp(join(tmpdir(), "trm-test-"))
  roots.push(dir)
  return dir
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

const binary = (data: Uint8Array, version = "1.2.3"): ManifestTool => ({
  name: "rtk",
  kind: "binary",
  version,
  sha256: sha256(data),
  url: "https://example.com/rtk",
})

describe("parseManifest", () => {
  test("keeps valid tools and drops malformed entries", () => {
    const manifest = parseManifest({
      version: 1,
      tools: [
        { name: "rtk", kind: "binary", version: "1.0.0", sha256: "a".repeat(64), url: "https://x/rtk" },
        { name: "skills", kind: "skills", version: "2.0.0", sha256: "b".repeat(64), url: "https://x/skills.tgz" },
        { name: "", kind: "binary", version: "1", sha256: "c".repeat(64), url: "https://x" },
        { name: "bad-hash", kind: "binary", version: "1", sha256: "nope", url: "https://x" },
        { name: "http", kind: "binary", version: "1", sha256: "d".repeat(64), url: "http://x" },
        { name: "kind", kind: "script", version: "1", sha256: "e".repeat(64), url: "https://x" },
      ],
    })
    expect(manifest?.tools.map((tool) => tool.name)).toEqual(["rtk", "skills"])
  })

  test("rejects a non-object manifest", () => {
    expect(parseManifest(undefined)).toBeUndefined()
    expect(parseManifest({ tools: [] })).toBeUndefined()
    expect(parseManifest({ version: 1 })).toBeUndefined()
  })
})

describe("compareVersions", () => {
  test("orders dotted versions numerically", () => {
    expect(compareVersions("1.2.3", "1.2.3")).toBe(0)
    expect(compareVersions("1.2.10", "1.2.9")).toBe(1)
    expect(compareVersions("v2.0.0", "1.9.9")).toBe(1)
    expect(compareVersions("1.0.0-beta.2", "1.0.0")).toBe(-1)
  })
})

describe("selectUpdate", () => {
  test("pinned never updates", () => {
    expect(selectUpdate({ policy: "pinned", installed: "1.0.0", available: "9.0.0" })).toBe("none")
  })

  test("auto installs only a newer version", () => {
    expect(selectUpdate({ policy: "auto", installed: "1.0.0", available: "1.0.0" })).toBe("none")
    expect(selectUpdate({ policy: "auto", installed: "1.0.0", available: "1.1.0" })).toBe("install")
    expect(selectUpdate({ policy: "auto", available: "1.0.0" })).toBe("install")
  })

  test("notify never installs", () => {
    expect(selectUpdate({ policy: "notify", installed: "1.0.0", available: "2.0.0" })).toBe("notify")
    expect(selectUpdate({ policy: "notify", available: "2.0.0" })).toBe("notify")
  })
})

describe("installTool", () => {
  test("installs a verified binary and keeps the previous copy", async () => {
    const dir = await root()
    const first = new TextEncoder().encode("one")
    const second = new TextEncoder().encode("two")

    expect(await installTool({ root: dir, tool: binary(first, "1.0.0"), download: async () => first })).toMatchObject({
      status: "installed",
      version: "1.0.0",
    })
    const target = toolPath(dir, { name: "rtk", kind: "binary" })
    expect(await readFile(target, "utf8")).toBe("one")

    expect(await installTool({ root: dir, tool: binary(second, "1.1.0"), download: async () => second })).toMatchObject({
      status: "installed",
      previous: `${target}.previous`,
    })
    expect(await readFile(target, "utf8")).toBe("two")
    expect(await readFile(`${target}.previous`, "utf8")).toBe("one")
  })

  test("rejects a checksum mismatch without touching the install", async () => {
    const dir = await root()
    const data = new TextEncoder().encode("payload")
    const target = toolPath(dir, { name: "rtk", kind: "binary" })
    await installTool({ root: dir, tool: binary(data, "1.0.0"), download: async () => data })

    const result = await installTool({
      root: dir,
      tool: { ...binary(data, "2.0.0"), sha256: "0".repeat(64) },
      download: async () => data,
    })
    expect(result).toMatchObject({ status: "rejected", reason: "checksum mismatch" })
    expect(await readFile(target, "utf8")).toBe("payload")
  })

  test("rejects when the health check fails or reports another version", async () => {
    const dir = await root()
    const data = new TextEncoder().encode("payload")
    const tool = binary(data, "1.0.0")

    expect(
      await installTool({
        root: dir,
        tool,
        download: async () => data,
        healthCheck: async () => {
          throw new Error("boom")
        },
      }),
    ).toMatchObject({ status: "rejected", reason: "health check failed" })

    expect(
      await installTool({ root: dir, tool, download: async () => data, healthCheck: async () => "rtk 9.9.9" }),
    ).toMatchObject({ status: "rejected" })
    expect(await readFile(toolPath(dir, tool), "utf8").catch(() => "missing")).toBe("missing")
  })

  test("rollback restores the kept copy", async () => {
    const dir = await root()
    const one = new TextEncoder().encode("one")
    const two = new TextEncoder().encode("two")
    await installTool({ root: dir, tool: binary(one, "1.0.0"), download: async () => one })
    await installTool({ root: dir, tool: binary(two, "1.1.0"), download: async () => two })

    expect(await rollbackTool(dir, { name: "rtk", kind: "binary" })).toBe(true)
    expect(await readFile(toolPath(dir, { name: "rtk", kind: "binary" }), "utf8")).toBe("one")
    expect(await rollbackTool(dir, { name: "rtk", kind: "binary" })).toBe(false)
  })

  test("installs a skills tarball and swaps the directory", async () => {
    const dir = await root()
    const staging = await mkdtemp(join(tmpdir(), "trm-src-"))
    try {
      const { mkdir, writeFile } = await import("node:fs/promises")
      await mkdir(join(staging, "bundle", "graphify"), { recursive: true })
      await writeFile(join(staging, "bundle", "graphify", "SKILL.md"), "---\nname: graphify\n---\n")
      const archive = join(staging, "skills.tgz")
      const tar = Bun.spawnSync(["tar", "-czf", archive, "-C", staging, "bundle"])
      expect(tar.exitCode).toBe(0)
      const data = new Uint8Array(await Bun.file(archive).arrayBuffer())

      const result = await installTool({
        root: dir,
        tool: { name: "bundled", kind: "skills", version: "1.0.0", sha256: sha256(data), url: "https://x/skills.tgz" },
        download: async () => data,
      })
      expect(result).toMatchObject({ status: "installed" })
      expect(await readFile(join(toolPath(dir, { name: "bundled", kind: "skills" }), "graphify", "SKILL.md"), "utf8")).toContain(
        "name: graphify",
      )
    } finally {
      await rm(staging, { recursive: true, force: true })
    }
  })
})
