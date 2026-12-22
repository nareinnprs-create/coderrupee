export * as MigrationPaths from "./paths"

import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { uniquePaths } from "./util"

export type OpenCodeLayout = {
  source?: string
  configDirs: string[]
  dataDirs: string[]
  stateDirs: string[]
  cacheDirs: string[]
  browserHistoryDirs: string[]
  browserProfileDirs: string[]
  sessionExportFiles: string[]
}

export type TargetLayout = {
  configDir: string
  dataDir: string
  stateDir: string
  cacheDir: string
  dbPath: string
  userDataDir?: string
}

function userHome(env: NodeJS.ProcessEnv) {
  return env.CODERRUPEE_TEST_HOME ?? env.USERPROFILE ?? env.HOME ?? os.homedir()
}

function xdg(env: NodeJS.ProcessEnv, home: string) {
  return {
    config: env.XDG_CONFIG_HOME ?? path.join(home, ".config"),
    data: env.XDG_DATA_HOME ?? path.join(home, ".local", "share"),
    state: env.XDG_STATE_HOME ?? path.join(home, ".local", "state"),
    cache: env.XDG_CACHE_HOME ?? path.join(home, ".cache"),
  }
}

async function expandBrowserProfiles(root: string) {
  const entries = await fs.readdir(root, { withFileTypes: true }).catch(() => [])
  return entries
    .filter((entry) => entry.isDirectory() && entry.name.startsWith("browser-profile"))
    .map((entry) => path.join(root, entry.name))
    .sort()
}

/**
 * Resolves the OpenCode directories to migrate from. With `source`, only paths
 * under that directory are considered so a migration never reads a real user
 * home by accident.
 */
export async function discoverOpenCodeLayout(
  options: { source?: string; home?: string; env?: NodeJS.ProcessEnv; platform?: NodeJS.Platform } = {},
): Promise<OpenCodeLayout> {
  const env = options.env ?? process.env
  const platform = options.platform ?? process.platform
  const home = options.home ?? userHome(env)
  const dirs = xdg(env, home)

  if (options.source) {
    const resolved = path.resolve(options.source)
    const stat = await fs.stat(resolved).catch(() => undefined)
    if (stat?.isFile()) {
      return {
        source: resolved,
        configDirs: [],
        dataDirs: [],
        stateDirs: [],
        cacheDirs: [],
        browserHistoryDirs: [],
        browserProfileDirs: [],
        sessionExportFiles: [resolved],
      }
    }

    const roots = uniquePaths([
      resolved,
      path.join(resolved, "config"),
      path.join(resolved, "share"),
      path.join(resolved, "data"),
      path.join(resolved, "state"),
      path.join(resolved, "cache"),
      path.join(resolved, ".config", "opencode"),
      path.join(resolved, ".local", "share", "opencode"),
      path.join(resolved, ".local", "state", "opencode"),
      path.join(resolved, ".cache", "opencode"),
      path.join(resolved, "config", "opencode"),
      path.join(resolved, "share", "opencode"),
      path.join(resolved, "state", "opencode"),
      path.join(resolved, "cache", "opencode"),
    ])

    const browserHistoryDirs = uniquePaths([
      ...roots.map((root) => path.join(root, "browser-history")),
      ...roots.filter((root) => path.basename(root) === "browser-history"),
    ])
    const profileRoots = uniquePaths([
      ...roots,
      path.join(resolved, "browser"),
      path.join(resolved, "browser-profiles"),
    ])
    const browserProfileDirs = (
      await Promise.all(profileRoots.map((root) => expandBrowserProfiles(root)))
    ).flat()
    const profiles = uniquePaths(browserProfileDirs)

    return {
      source: resolved,
      configDirs: roots,
      dataDirs: roots,
      stateDirs: roots,
      cacheDirs: roots,
      browserHistoryDirs,
      browserProfileDirs: profiles,
      sessionExportFiles: [],
    }
  }

  const configRoot = path.join(dirs.config, "opencode")
  const dataRoot = path.join(dirs.data, "opencode")
  const stateRoot = path.join(dirs.state, "opencode")
  const cacheRoot = path.join(dirs.cache, "opencode")
  const configDirs = uniquePaths([configRoot])
  const dataDirs = uniquePaths([dataRoot])
  const stateDirs = uniquePaths([stateRoot])
  const cacheDirs = uniquePaths([cacheRoot])

  const browserHistoryDirs = uniquePaths(
    platform === "win32"
      ? [path.join(env.APPDATA ?? path.join(home, "AppData", "Roaming"), "ai.opencode.desktop", "browser-history")]
      : platform === "darwin"
        ? [path.join(home, "Library", "Application Support", "ai.opencode.desktop", "browser-history")]
        : [path.join(dirs.config, "ai.opencode.desktop", "browser-history")],
  )

  const profileRoots =
    platform === "win32"
      ? [path.join(env.LOCALAPPDATA ?? path.join(home, "AppData", "Local"), "co.anomaly.opencode")]
      : platform === "darwin"
        ? [path.join(home, "Library", "Application Support", "co.anomaly.opencode")]
        : [path.join(dirs.config, "co.anomaly.opencode")]
  const browserProfileDirs = (await Promise.all(profileRoots.map((root) => expandBrowserProfiles(root)))).flat()

  return {
    configDirs,
    dataDirs,
    stateDirs,
    cacheDirs,
    browserHistoryDirs,
    browserProfileDirs,
    sessionExportFiles: [],
  }
}

/** CoderRupee desktop user data directory, where browser history and import bundles live. */
export async function discoverTargetUserData(
  options: { home?: string; env?: NodeJS.ProcessEnv; platform?: NodeJS.Platform } = {},
): Promise<string | undefined> {
  const env = options.env ?? process.env
  const platform = options.platform ?? process.platform
  const home = options.home ?? userHome(env)
  const ids = ["ai.coderrupee.desktop", "ai.coderrupee.desktop.dev", "ai.coderrupee.desktop.beta"]

  const candidates = ids.map((id) => {
    if (platform === "win32") return path.join(env.APPDATA ?? path.join(home, "AppData", "Roaming"), id)
    if (platform === "darwin") return path.join(home, "Library", "Application Support", id)
    return path.join(env.XDG_CONFIG_HOME ?? path.join(home, ".config"), id)
  })

  for (const candidate of candidates) {
    const stat = await fs.stat(candidate).catch(() => undefined)
    if (stat?.isDirectory()) return candidate
  }
  return candidates[0]
}

export function targetBrowserImportDir(userDataDir: string) {
  return path.join(userDataDir, "browser-import")
}
