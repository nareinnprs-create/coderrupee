import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { hasExistingAppState } from "./install-state"

const MARKER = ".dev-profile-migrated"

// Caches, locks, logs, and regenerated CLI copies are machine-local; only the profile stores and
// window/workspace state are worth carrying over.
const SKIP = new Set([
  "Cache",
  "Code Cache",
  "GPUCache",
  "DawnGraphiteCache",
  "DawnWebGPUCache",
  "Crashpad",
  "DIPS",
  "DIPS-wal",
  "SharedStorage",
  "SharedStorage-wal",
  "blob_storage",
  "logs",
  "lockfile",
  "DevToolsActivePort",
  "SingletonLock",
  "SingletonCookie",
  "SingletonSocket",
  "bin",
  "cli",
])

export type ProfileMigrationResult = {
  status: "skipped" | "migrated"
  reason?: string
  copied: string[]
}

/**
 * The broken 2.0.0 "prod" build baked the dev channel, so it wrote everything into
 * `ai.coderrupee.desktop.dev`. On the first prod launch, copy that profile into the empty prod
 * userData directory. Existing prod state is never overwritten; the marker makes this one-time.
 */
export function migrateDevProfile(input: {
  channel: string
  packaged: boolean
  userDataPath: string
  devUserDataPath: string
}): ProfileMigrationResult {
  if (!input.packaged || input.channel !== "prod") return { status: "skipped", reason: "not-prod", copied: [] }
  const marker = join(input.userDataPath, MARKER)
  if (existsSync(marker)) return { status: "skipped", reason: "already-checked", copied: [] }

  mkdirSync(input.userDataPath, { recursive: true })
  const prodEntries = readdirSync(input.userDataPath, { withFileTypes: true })
  if (hasExistingAppState(prodEntries)) {
    writeFileSync(marker, "prod-has-state\n", "utf8")
    return { status: "skipped", reason: "prod-has-state", copied: [] }
  }

  const devEntries = existsSync(input.devUserDataPath)
    ? readdirSync(input.devUserDataPath, { withFileTypes: true })
    : []
  if (!hasExistingAppState(devEntries)) {
    writeFileSync(marker, "no-dev-state\n", "utf8")
    return { status: "skipped", reason: "no-dev-state", copied: [] }
  }

  const copied: string[] = []
  for (const entry of devEntries) {
    if (SKIP.has(entry.name)) continue
    const target = join(input.userDataPath, entry.name)
    if (existsSync(target)) continue
    try {
      cpSync(join(input.devUserDataPath, entry.name), target, { recursive: true, force: false, errorOnExist: false })
      copied.push(entry.name)
    } catch {}
  }
  writeFileSync(marker, copied.length ? `copied ${copied.length}\n` : "copied none\n", "utf8")
  return { status: "migrated", copied }
}
