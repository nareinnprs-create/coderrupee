import { spawn, type ChildProcess } from "node:child_process"
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs"
import { dirname, extname, isAbsolute, join, relative, resolve } from "node:path"
import { updatePaths } from "./updater-transaction"

export type InstallAction = { type: "uninstall" } | { type: "apply-update"; path?: string }

export function parseInstallAction(argv: readonly string[]): InstallAction | undefined {
  if (argv.includes("--uninstall")) return { type: "uninstall" }
  const index = argv.findIndex((arg) => arg === "--apply-update" || arg.startsWith("--apply-update="))
  if (index === -1) return undefined
  const arg = argv[index]!
  if (arg.startsWith("--apply-update=")) {
    return { type: "apply-update", path: arg.slice("--apply-update=".length) || undefined }
  }
  const next = argv[index + 1]
  return { type: "apply-update", path: next && !next.startsWith("--") ? next : undefined }
}

export function resolveStagedInstaller(userDataPath: string, requested?: string) {
  const staging = updatePaths(userDataPath).staging
  const fromMarker = (): string | undefined => {
    try {
      const parsed = JSON.parse(readFileSync(updatePaths(userDataPath).marker, "utf8")) as { stagedPath?: unknown }
      return typeof parsed.stagedPath === "string" ? parsed.stagedPath : undefined
    } catch {
      return undefined
    }
  }
  const candidate = requested ?? fromMarker()
  if (!candidate) throw new Error("No staged update installer found")
  if (!isAbsolute(candidate)) throw new Error("Staged update installer path must be absolute")

  const resolved = resolve(candidate)
  const info = statSync(resolved, { throwIfNoEntry: false })
  if (!info?.isFile()) throw new Error(`Staged update installer not found: ${resolved}`)
  const stagingRoot = existsSync(staging) ? realpathSync(staging) : resolve(staging)
  const rel = relative(stagingRoot, realpathSync(resolved))
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) {
    throw new Error("Staged update installer must live inside the update staging directory")
  }
  return resolved
}

export function uninstallerPath(exePath: string, productName: string) {
  return join(dirname(exePath), `Uninstall ${productName}.exe`)
}

type SpawnLike = (
  command: string,
  args: readonly string[],
  options: { detached: boolean; stdio: "ignore" },
) => Pick<ChildProcess, "unref">

/** Spawn the NSIS uninstaller or a verified staged installer detached, then let the caller quit. */
export function runInstallAction(
  action: InstallAction,
  deps: {
    userDataPath: string
    exePath: string
    productName: string
    platform?: NodeJS.Platform
    spawn?: SpawnLike
  },
) {
  const platform = deps.platform ?? process.platform
  const launch = deps.spawn ?? spawn

  if (action.type === "uninstall") {
    if (platform !== "win32") throw new Error("--uninstall is only supported on Windows")
    const uninstaller = uninstallerPath(deps.exePath, deps.productName)
    if (!existsSync(uninstaller)) throw new Error(`Uninstaller not found: ${uninstaller}`)
    launch(uninstaller, ["/S"], { detached: true, stdio: "ignore" }).unref()
    return { target: uninstaller }
  }

  if (platform !== "win32") throw new Error("--apply-update is only supported on Windows")
  const installer = resolveStagedInstaller(deps.userDataPath, action.path)
  if (extname(installer).toLowerCase() !== ".exe") throw new Error("Staged update installer must be an .exe")
  launch(installer, ["/S"], { detached: true, stdio: "ignore" }).unref()
  return { target: installer }
}
