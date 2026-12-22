import { afterEach, describe, expect, test } from "bun:test"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { appCacheRoot, cleanupStaleUpdaterCache, readUpdaterCacheDirName } from "./updater-cleanup"
import { updatePaths, writeUpdateMarker } from "./updater-transaction"

const roots: string[] = []
function tempRoot() {
  const root = mkdtempSync(join(tmpdir(), "coderrupee-updater-cleanup-"))
  roots.push(root)
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe("updater cache paths", () => {
  test("resolves the electron-updater cache root per platform", () => {
    expect(appCacheRoot({ platform: "win32", env: { LOCALAPPDATA: "C:\\Local" }, home: "C:\\Home" })).toBe("C:\\Local")
    expect(appCacheRoot({ platform: "win32", env: {}, home: "C:\\Home" })).toBe(join("C:\\Home", "AppData", "Local"))
    expect(appCacheRoot({ platform: "darwin", env: {}, home: "/Users/me" })).toBe(join("/Users/me", "Library", "Caches"))
    expect(appCacheRoot({ platform: "linux", env: { XDG_CACHE_HOME: "/cache" }, home: "/home/me" })).toBe("/cache")
  })

  test("reads updaterCacheDirName from app-update.yml and falls back to the CoderRupee default", () => {
    const root = tempRoot()
    const yml = join(root, "app-update.yml")
    writeFileSync(yml, "owner: x\nrepo: y\nprovider: github\nchannel: latest\nupdaterCacheDirName: '@coderrupeedesktop-updater'\n")
    expect(readUpdaterCacheDirName(yml)).toBe("@coderrupeedesktop-updater")
    writeFileSync(yml, "updaterCacheDirName: custom-cache\n")
    expect(readUpdaterCacheDirName(yml)).toBe("custom-cache")
    expect(readUpdaterCacheDirName(join(root, "missing.yml"))).toBe("@coderrupeedesktop-updater")
  })
})

describe("cleanupStaleUpdaterCache", () => {
  test("removes a pending marker and staging files for a release older than the running app", async () => {
    const root = tempRoot()
    const userData = join(root, "userData")
    const cacheRoot = join(root, "cache")
    const paths = updatePaths(userData)
    mkdirSync(paths.staging, { recursive: true })
    writeFileSync(join(paths.staging, "coderrupee-desktop-win-x64.exe"), "old 1.2.4 installer")
    await writeUpdateMarker(userData, {
      targetVersion: "1.2.4",
      previousVersion: "2.6.7",
      strategy: "installer",
      state: "applying",
      stagedPath: join(paths.staging, "coderrupee-desktop-win-x64.exe"),
      startedAt: new Date().toISOString(),
    })

    const result = await cleanupStaleUpdaterCache({
      userDataPath: userData,
      cacheRoot,
      currentVersion: "2.6.7",
      hasPendingReadyUpdate: false,
    })

    expect(existsSync(paths.marker)).toBe(false)
    expect(existsSync(paths.staging)).toBe(false)
    expect(result.removed).toContain(paths.marker)
  })

  test("keeps a newer staged installer when no pending ready update exists", async () => {
    const root = tempRoot()
    const userData = join(root, "userData")
    const paths = updatePaths(userData)
    mkdirSync(paths.staging, { recursive: true })
    const staged = join(paths.staging, "coderrupee-desktop-win-x64.exe")
    writeFileSync(staged, "new installer")
    await writeUpdateMarker(userData, {
      targetVersion: "2.6.8",
      previousVersion: "2.6.7",
      strategy: "installer",
      state: "staged",
      stagedPath: staged,
      startedAt: new Date().toISOString(),
    })

    await cleanupStaleUpdaterCache({
      userDataPath: userData,
      cacheRoot: join(root, "cache"),
      currentVersion: "2.6.7",
      hasPendingReadyUpdate: false,
    })

    expect(existsSync(paths.marker)).toBe(true)
    expect(readFileSync(staged, "utf8")).toBe("new installer")
  })

  test("removes unmarked staging leftovers and electron-updater pending cache unless a newer update is ready", async () => {
    const root = tempRoot()
    const userData = join(root, "userData")
    const cacheRoot = join(root, "cache")
    const paths = updatePaths(userData)
    mkdirSync(paths.staging, { recursive: true })
    writeFileSync(join(paths.staging, "leftover.exe"), "stale")
    const pending = join(cacheRoot, "@coderrupeedesktop-updater", "pending")
    mkdirSync(pending, { recursive: true })
    writeFileSync(join(pending, "temp-coderrupee-desktop-win-x64.exe"), "stale 6 MB")
    writeFileSync(join(cacheRoot, "@coderrupeedesktop-updater", "installer.exe"), "stale")

    const stale = await cleanupStaleUpdaterCache({
      userDataPath: userData,
      cacheRoot,
      currentVersion: "2.6.7",
      hasPendingReadyUpdate: false,
    })
    expect(existsSync(paths.staging)).toBe(false)
    expect(existsSync(pending)).toBe(false)
    expect(existsSync(join(cacheRoot, "@coderrupeedesktop-updater", "installer.exe"))).toBe(false)
    expect(stale.removed.length).toBeGreaterThanOrEqual(3)

    mkdirSync(pending, { recursive: true })
    writeFileSync(join(pending, "coderrupee-desktop-win-x64.exe"), "new")
    await cleanupStaleUpdaterCache({
      userDataPath: userData,
      cacheRoot,
      currentVersion: "2.6.7",
      hasPendingReadyUpdate: true,
    })
    expect(existsSync(join(pending, "coderrupee-desktop-win-x64.exe"))).toBe(true)
  })
})
