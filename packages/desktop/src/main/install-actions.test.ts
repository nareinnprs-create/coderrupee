import { afterEach, describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parseInstallAction, resolveStagedInstaller, runInstallAction, uninstallerPath } from "./install-actions"
import { updatePaths } from "./updater-transaction"

const roots: string[] = []
function tempRoot() {
  const root = mkdtempSync(join(tmpdir(), "coderrupee-install-actions-"))
  roots.push(root)
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

function fakeSpawn() {
  const calls: Array<{ command: string; args: readonly string[]; detached: boolean; unrefed: boolean }> = []
  return {
    calls,
    spawn: (command: string, args: readonly string[], options: { detached: boolean; stdio: "ignore" }) => {
      const record = { command, args, detached: options.detached, unrefed: false }
      calls.push(record)
      return {
        unref() {
          record.unrefed = true
        },
      }
    },
  }
}

describe("install action arguments", () => {
  test("parses --uninstall and --apply-update forms", () => {
    expect(parseInstallAction(["CoderRupee.exe", "--uninstall"])).toEqual({ type: "uninstall" })
    expect(parseInstallAction(["CoderRupee.exe", "--apply-update", "C:\\updates\\a.exe"])).toEqual({
      type: "apply-update",
      path: "C:\\updates\\a.exe",
    })
    expect(parseInstallAction(["CoderRupee.exe", "--apply-update=C:\\updates\\a.exe"])).toEqual({
      type: "apply-update",
      path: "C:\\updates\\a.exe",
    })
    expect(parseInstallAction(["CoderRupee.exe", "--apply-update"])).toEqual({ type: "apply-update", path: undefined })
    expect(parseInstallAction(["CoderRupee.exe", "--apply-update", "--settings"])).toEqual({
      type: "apply-update",
      path: undefined,
    })
    expect(parseInstallAction(["CoderRupee.exe", "--new-window"])).toBeUndefined()
  })
})

describe("staged installer resolution", () => {
  test("accepts an installer inside the update staging directory", () => {
    const root = tempRoot()
    const staging = updatePaths(root).staging
    mkdirSync(staging, { recursive: true })
    const installer = join(staging, "coderrupee-desktop-win-x64.exe")
    writeFileSync(installer, "installer")

    expect(resolveStagedInstaller(root, installer)).toBe(installer)
  })

  test("falls back to the pending update marker", () => {
    const root = tempRoot()
    const paths = updatePaths(root)
    mkdirSync(paths.staging, { recursive: true })
    const installer = join(paths.staging, "coderrupee-desktop-win-x64.exe")
    writeFileSync(installer, "installer")
    writeFileSync(
      paths.marker,
      JSON.stringify({
        targetVersion: "2.6.8",
        previousVersion: "2.6.7",
        strategy: "installer",
        state: "applying",
        stagedPath: installer,
        startedAt: new Date().toISOString(),
      }),
    )

    expect(resolveStagedInstaller(root)).toBe(installer)
  })

  test("rejects missing, relative, and out-of-staging paths", () => {
    const root = tempRoot()
    const paths = updatePaths(root)
    mkdirSync(paths.staging, { recursive: true })
    const outside = join(root, "outside.exe")
    writeFileSync(outside, "installer")

    expect(() => resolveStagedInstaller(root)).toThrow("No staged update installer found")
    expect(() => resolveStagedInstaller(root, "relative.exe")).toThrow("must be absolute")
    expect(() => resolveStagedInstaller(root, outside)).toThrow("inside the update staging directory")
    expect(() => resolveStagedInstaller(root, join(paths.staging, "missing.exe"))).toThrow("not found")
  })
})

describe("install actions", () => {
  test("spawns the uninstaller silently and detached", () => {
    const root = tempRoot()
    const exe = join(root, "CoderRupee.exe")
    writeFileSync(exe, "app")
    writeFileSync(uninstallerPath(exe, "CoderRupee"), "uninstaller")
    const spawned = fakeSpawn()

    const result = runInstallAction(
      { type: "uninstall" },
      { userDataPath: join(root, "userData"), exePath: exe, productName: "CoderRupee", platform: "win32", spawn: spawned.spawn },
    )

    expect(result.target).toBe(join(root, "Uninstall CoderRupee.exe"))
    expect(spawned.calls).toEqual([
      { command: join(root, "Uninstall CoderRupee.exe"), args: ["/S"], detached: true, unrefed: true },
    ])
  })

  test("fails clearly when the uninstaller is missing or the platform is unsupported", () => {
    const root = tempRoot()
    const exe = join(root, "CoderRupee.exe")
    const spawned = fakeSpawn()
    const deps = { userDataPath: join(root, "userData"), exePath: exe, productName: "CoderRupee", spawn: spawned.spawn }

    expect(() => runInstallAction({ type: "uninstall" }, { ...deps, platform: "win32" })).toThrow("Uninstaller not found")
    expect(() => runInstallAction({ type: "uninstall" }, { ...deps, platform: "linux" })).toThrow("only supported on Windows")
    expect(spawned.calls).toHaveLength(0)
  })

  test("spawns only a verified staged .exe installer", () => {
    const root = tempRoot()
    const staging = updatePaths(join(root, "userData")).staging
    mkdirSync(staging, { recursive: true })
    const installer = join(staging, "coderrupee-desktop-win-x64.exe")
    writeFileSync(installer, "installer")
    const spawned = fakeSpawn()
    const deps = {
      userDataPath: join(root, "userData"),
      exePath: join(root, "CoderRupee.exe"),
      productName: "CoderRupee",
      platform: "win32" as const,
      spawn: spawned.spawn,
    }

    const result = runInstallAction({ type: "apply-update", path: installer }, deps)
    expect(result.target).toBe(installer)
    expect(spawned.calls).toEqual([{ command: installer, args: ["/S"], detached: true, unrefed: true }])

    const wrongExt = join(staging, "coderrupee-desktop-win-x64.msi")
    writeFileSync(wrongExt, "not allowed")
    expect(() => runInstallAction({ type: "apply-update", path: wrongExt }, deps)).toThrow("must be an .exe")
    expect(() => runInstallAction({ type: "apply-update", path: installer }, { ...deps, platform: "darwin" })).toThrow(
      "only supported on Windows",
    )
  })
})
