import { existsSync, readFileSync } from "node:fs"
import { rm } from "node:fs/promises"
import { homedir } from "node:os"
import { join } from "node:path"
import { clearUpdateMarker, readUpdateMarker, updatePaths } from "./updater-transaction"
import { isNewerVersion } from "./version"

export const DEFAULT_UPDATER_CACHE_DIR = "@coderrupeedesktop-updater"

export function appCacheRoot(input?: { platform?: NodeJS.Platform; env?: NodeJS.ProcessEnv; home?: string }) {
  const platform = input?.platform ?? process.platform
  const env = input?.env ?? process.env
  const home = input?.home ?? homedir()
  if (platform === "win32") return env.LOCALAPPDATA || join(home, "AppData", "Local")
  if (platform === "darwin") return join(home, "Library", "Caches")
  return env.XDG_CACHE_HOME || join(home, ".cache")
}

export function readUpdaterCacheDirName(appUpdateYmlPath: string) {
  const raw = existsSync(appUpdateYmlPath) ? readFileSync(appUpdateYmlPath, "utf8") : ""
  const match = raw.match(/^updaterCacheDirName:\s*['"]?([^'"\r\n]+)['"]?\s*$/m)
  return match?.[1]?.trim() || DEFAULT_UPDATER_CACHE_DIR
}

/**
 * Drop pending installers that can no longer be a valid upgrade (older/equal to the running
 * version, or left behind without a pending marker). A newer persisted ready update is kept.
 */
export async function cleanupStaleUpdaterCache(input: {
  userDataPath: string
  cacheRoot: string
  cacheDirName?: string
  currentVersion: string
  hasPendingReadyUpdate: boolean
}) {
  const removed: string[] = []
  const paths = updatePaths(input.userDataPath)
  const marker = await readUpdateMarker(input.userDataPath)
  if (marker && !isNewerVersion(marker.targetVersion, input.currentVersion)) {
    await clearUpdateMarker(input.userDataPath)
    removed.push(paths.marker)
    if (existsSync(paths.staging)) {
      await rm(paths.staging, { recursive: true, force: true })
      removed.push(paths.staging)
    }
  } else if (!marker && existsSync(paths.staging)) {
    await rm(paths.staging, { recursive: true, force: true })
    removed.push(paths.staging)
  }

  if (!input.hasPendingReadyUpdate) {
    const cacheDir = join(input.cacheRoot, input.cacheDirName ?? DEFAULT_UPDATER_CACHE_DIR)
    for (const target of [join(cacheDir, "pending"), join(cacheDir, "installer.exe")]) {
      if (!existsSync(target)) continue
      await rm(target, { recursive: true, force: true })
      removed.push(target)
    }
  }
  return { removed }
}
