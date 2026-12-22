import { afterEach, describe, expect, test } from "bun:test"
import { createHash } from "node:crypto"
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  appendApplyLog,
  beginUpdateApply,
  parseDigest,
  readApplyLog,
  readUpdateMarker,
  reconcileUpdateTransaction,
  restoreBackup,
  safeAssetName,
  stageDownload,
  swapStagedFile,
  updatePaths,
  verifyChecksum,
} from "./updater-transaction"

const roots: string[] = []

async function tempRoot() {
  const root = await mkdtemp(join(tmpdir(), "coderrupee-updater-"))
  roots.push(root)
  return root
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

const payload = "coderrupee-update-payload"
const sha256 = createHash("sha256").update(payload).digest("hex")
const sha512Base64 = createHash("sha512").update(payload).digest("base64")

describe("update digest verification", () => {
  test("parses prefixed, bare hex, and base64 sha512 digests", () => {
    expect(parseDigest(`sha256:${sha256}`)).toEqual({ algorithm: "sha256", encoding: "hex", value: sha256 })
    expect(parseDigest(sha256)?.algorithm).toBe("sha256")
    expect(parseDigest(sha512Base64)).toEqual({ algorithm: "sha512", encoding: "base64", value: sha512Base64 })
    expect(parseDigest("sha256:not-hex")).toBeUndefined()
    expect(parseDigest("")).toBeUndefined()
    expect(parseDigest(42)).toBeUndefined()
  })

  test("verifies matching checksums and rejects mismatches", () => {
    expect(verifyChecksum(payload, `sha256:${sha256}`)).toBe(true)
    expect(verifyChecksum(payload, sha512Base64)).toBe(true)
    expect(verifyChecksum(`${payload}!`, `sha256:${sha256}`)).toBe(false)
    expect(verifyChecksum(payload, "sha256:deadbeef")).toBe(false)
    expect(verifyChecksum(payload, undefined)).toBe(false)
  })
})

describe("update staging", () => {
  test("downloads to a temporary part, verifies, and renames into staging", async () => {
    const root = await tempRoot()
    const staging = join(root, "staging")
    const progress: number[] = []
    const path = await stageDownload({
      url: "https://github.com/nareinnprs-create/coderrupee/releases/download/v2.0.0/installer.exe",
      assetName: "installer.exe",
      stagingDir: staging,
      expectedDigest: `sha256:${sha256}`,
      expectedSize: Buffer.byteLength(payload),
      onProgress: (fraction) => progress.push(fraction),
      fetchImpl: (async () => new Response(payload)) as typeof fetch,
    })

    expect(path).toBe(join(staging, "installer.exe"))
    expect(await readFile(path, "utf8")).toBe(payload)
    await expect(stat(`${path}.part`)).rejects.toThrow()
    expect(progress.at(-1)).toBe(1)
  })

  test("reuses an already verified staged file without fetching again", async () => {
    const root = await tempRoot()
    const staging = join(root, "staging")
    const options = {
      url: "https://example.invalid/installer.exe",
      assetName: "installer.exe",
      stagingDir: staging,
      expectedDigest: `sha256:${sha256}`,
      fetchImpl: (async () => new Response(payload)) as typeof fetch,
    }
    await stageDownload(options)

    let fetches = 0
    const path = await stageDownload({
      ...options,
      fetchImpl: (async () => {
        fetches++
        return new Response(payload)
      }) as typeof fetch,
    })
    expect(path).toBe(join(staging, "installer.exe"))
    expect(fetches).toBe(0)
  })

  test("rejects a checksum mismatch and leaves no staged file behind", async () => {
    const root = await tempRoot()
    const staging = join(root, "staging")
    await expect(
      stageDownload({
        url: "https://example.invalid/installer.exe",
        assetName: "installer.exe",
        stagingDir: staging,
        expectedDigest: `sha256:${"0".repeat(64)}`,
        fetchImpl: (async () => new Response(payload)) as typeof fetch,
      }),
    ).rejects.toThrow("checksum mismatch")
    await expect(stat(join(staging, "installer.exe"))).rejects.toThrow()
    await expect(stat(join(staging, "installer.exe.part"))).rejects.toThrow()
  })

  test("rejects a size mismatch and unsafe asset names", async () => {
    const root = await tempRoot()
    await expect(
      stageDownload({
        url: "https://example.invalid/installer.exe",
        assetName: "installer.exe",
        stagingDir: join(root, "staging"),
        expectedSize: 1,
        fetchImpl: (async () => new Response(payload)) as typeof fetch,
      }),
    ).rejects.toThrow("size mismatch")
    expect(safeAssetName("../installer.exe")).toBeUndefined()
    expect(safeAssetName("nested/installer.exe")).toBeUndefined()
    expect(safeAssetName("installer.exe")).toBe("installer.exe")
  })
})

describe("atomic swap and rollback", () => {
  test("swaps the staged file into place and keeps the previous file as backup", async () => {
    const root = await tempRoot()
    const target = join(root, "CoderRupee.AppImage")
    const backup = join(root, "CoderRupee.AppImage.backup")
    const staged = join(root, "staging", "new.AppImage")
    await mkdir(join(root, "staging"), { recursive: true })
    await writeFile(target, "old")
    await writeFile(staged, "new")

    const result = await swapStagedFile({ stagedPath: staged, targetPath: target, backupPath: backup })

    expect(result).toEqual({ hadTarget: true })
    expect(await readFile(target, "utf8")).toBe("new")
    expect(await readFile(backup, "utf8")).toBe("old")
  })

  test("restores the backup over a failed update", async () => {
    const root = await tempRoot()
    const target = join(root, "CoderRupee.AppImage")
    const backup = join(root, "CoderRupee.AppImage.backup")
    const staged = join(root, "staging", "new.AppImage")
    await mkdir(join(root, "staging"), { recursive: true })
    await writeFile(target, "old")
    await writeFile(staged, "new")
    await swapStagedFile({ stagedPath: staged, targetPath: target, backupPath: backup })

    expect(await restoreBackup({ targetPath: target, backupPath: backup })).toBe(true)
    expect(await readFile(target, "utf8")).toBe("old")
    expect(await restoreBackup({ targetPath: target, backupPath: backup })).toBe(false)
  })

  test("leaves the target untouched when the staged file is missing", async () => {
    const root = await tempRoot()
    const target = join(root, "CoderRupee.AppImage")
    await writeFile(target, "old")

    await expect(
      swapStagedFile({ stagedPath: join(root, "missing"), targetPath: target, backupPath: join(root, "backup") }),
    ).rejects.toThrow()
    expect(await readFile(target, "utf8")).toBe("old")
  })
})

describe("update transaction markers and apply log", () => {
  test("confirms an applied update on the first launch of the target version", async () => {
    const root = await tempRoot()
    const backup = join(root, "old.AppImage")
    await writeFile(backup, "old")
    await beginUpdateApply({
      userDataPath: root,
      targetVersion: "2.1.0",
      previousVersion: "2.0.0",
      strategy: "swap",
      targetPath: join(root, "CoderRupee.AppImage"),
      backupPath: backup,
    })

    expect((await readUpdateMarker(root))?.state).toBe("applying")
    const result = await reconcileUpdateTransaction({ userDataPath: root, currentVersion: "2.1.0" })

    expect(result).toEqual({ status: "applied", version: "2.1.0" })
    expect(await readUpdateMarker(root)).toBeUndefined()
    await expect(stat(backup)).rejects.toThrow()
    expect((await readApplyLog(root)).map((entry) => entry.event)).toEqual(["apply.started", "apply.confirmed"])
  })

  test("rolls back a swap when the old version launches after an apply", async () => {
    const root = await tempRoot()
    const target = join(root, "CoderRupee.AppImage")
    const backup = join(root, "CoderRupee.AppImage.backup")
    const staged = join(root, "staging", "new.AppImage")
    await mkdir(join(root, "staging"), { recursive: true })
    await writeFile(target, "old")
    await writeFile(staged, "new")
    await swapStagedFile({ stagedPath: staged, targetPath: target, backupPath: backup })
    await beginUpdateApply({
      userDataPath: root,
      targetVersion: "2.1.0",
      previousVersion: "2.0.0",
      strategy: "swap",
      targetPath: target,
      backupPath: backup,
    })

    const result = await reconcileUpdateTransaction({ userDataPath: root, currentVersion: "2.0.0" })

    expect(result).toEqual({ status: "rolled-back", restored: true })
    expect(await readFile(target, "utf8")).toBe("old")
    expect(await readUpdateMarker(root)).toBeUndefined()
    expect((await readApplyLog(root)).map((entry) => entry.event)).toEqual(["apply.started", "apply.rolledBack"])
  })

  test("logs a failed installer apply and clears the marker", async () => {
    const root = await tempRoot()
    await beginUpdateApply({
      userDataPath: root,
      targetVersion: "2.1.0",
      previousVersion: "2.0.0",
      strategy: "installer",
    })

    const result = await reconcileUpdateTransaction({ userDataPath: root, currentVersion: "2.0.0" })

    expect(result).toEqual({ status: "rolled-back", restored: false })
    expect(await readUpdateMarker(root)).toBeUndefined()
  })

  test("discards a staged-only marker and reports none when there is no transaction", async () => {
    const root = await tempRoot()
    expect(await reconcileUpdateTransaction({ userDataPath: root, currentVersion: "2.0.0" })).toEqual({
      status: "none",
    })

    const paths = updatePaths(root)
    await writeUpdateMarkerForTest(paths.marker, {
      targetVersion: "2.1.0",
      previousVersion: "2.0.0",
      strategy: "installer",
      state: "staged",
      startedAt: new Date().toISOString(),
    })
    expect(await reconcileUpdateTransaction({ userDataPath: root, currentVersion: "2.0.0" })).toEqual({
      status: "discarded",
    })
  })

  test("discards an applying marker whose target is older than the running version", async () => {
    const root = await tempRoot()
    await beginUpdateApply({
      userDataPath: root,
      targetVersion: "1.2.4",
      previousVersion: "2.0.0",
      strategy: "installer",
    })

    expect(await reconcileUpdateTransaction({ userDataPath: root, currentVersion: "2.6.7" })).toEqual({
      status: "discarded",
    })
    expect(await readUpdateMarker(root)).toBeUndefined()
  })

  test("appends and reads JSON lines in the apply log", async () => {
    const root = await tempRoot()
    await appendApplyLog(root, { event: "download.verified", version: "2.1.0" })
    await appendApplyLog(root, { event: "download.failed", reason: "checksum" })

    const entries = await readApplyLog(root)
    expect(entries.map((entry) => entry.event)).toEqual(["download.verified", "download.failed"])
    expect(entries[0]?.version).toBe("2.1.0")
    expect(typeof entries[0]?.at).toBe("string")
  })
})

async function writeUpdateMarkerForTest(path: string, marker: object) {
  const { mkdir, writeFile } = await import("node:fs/promises")
  const { dirname } = await import("node:path")
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, JSON.stringify(marker))
}
