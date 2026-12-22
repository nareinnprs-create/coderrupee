export * as MigrationOpenCode from "./opencode"

import fs from "node:fs/promises"
import path from "node:path"
import {
  formatBytes,
  isRecord,
  readJsoncFile,
  type MigrationReport,
  type SectionName,
  type SectionReport,
} from "./util"
import { discoverOpenCodeLayout, type OpenCodeLayout, type TargetLayout } from "./paths"
import { migrateConfig } from "./config"
import { migrateSessions, readSessionSourceStats, type SessionProgress } from "./sessions"
import { migrateCredentials } from "./credentials"
import { migratePreferences } from "./preferences"
import { migrateBrowser, readOpenCodeBrowserHistory } from "./browser"
import { migrateWorkspace } from "./workspace"
import { hasTable, openSqliteReadOnly, tableColumns } from "./util"

export type OpenCodeStatus = {
  source: string
  layout: OpenCodeLayout
  config: { files: string[]; present: boolean }
  sessions: {
    db?: string
    exists: boolean
    sizeBytes?: number
    exportFiles: string[]
    projects: number
    sessions: number
    messages: number
    parts: number
    sessionMessages: number
    error?: string
  }
  auth: { file?: string; entries: number; providers: string[] }
  preferences: {
    files: string[]
    kvKeys?: number
    modelRecent?: number
    modelFavorites?: number
    modelVariants?: number
    promptHistory?: number
  }
  browser: {
    historyDirs: string[]
    profileDirs: string[]
    historyPages: number
    profileHistoryPages: number
    bookmarks: number
    cookies: number
    protectedCookies: number
    passkeys: number
  }
  workspace: {
    toolOutput: boolean
    repos: boolean
    snapshot: boolean
    worktrees: number
    projectDirectories: number
    workspaces: number
    shells: number
  }
}

export type OpenCodeMigrationOptions = {
  source?: string
  home?: string
  env?: NodeJS.ProcessEnv
  platform?: NodeJS.Platform
  targets: TargetLayout
  dryRun: boolean
  yes: boolean
  force: boolean
  sections: SectionName[]
  existingAuth?: Record<string, unknown>
  writeCredential?: (providerID: string, info: Record<string, unknown> & { type: string }) => Promise<void>
  confirmAuth?: () => Promise<boolean>
  onProgress?: (progress: SessionProgress) => void
}

async function firstFile(dirs: string[], names: string[]) {
  for (const name of names) {
    for (const dir of dirs) {
      const file = path.join(dir, name)
      const ok = await fs
        .stat(file)
        .then((info) => info.isFile())
        .catch(() => false)
      if (ok) return file
    }
  }
  return undefined
}

async function findSourceDb(dataDirs: string[]) {
  for (const dir of dataDirs) {
    const candidate = path.join(dir, "opencode.db")
    if (await fs.stat(candidate).then((info) => info.isFile()).catch(() => false)) return candidate
    const entries = await fs.readdir(dir).catch(() => [])
    const other = entries.find((name) => /^opencode.*\.db$/i.test(name))
    if (other) {
      const file = path.join(dir, other)
      if (await fs.stat(file).then((info) => info.isFile()).catch(() => false)) return file
    }
  }
  return undefined
}

async function readKvCount(file: string) {
  try {
    const raw = await readJsoncFile(file)
    return isRecord(raw) ? Object.keys(raw).length : 0
  } catch {
    return 0
  }
}

async function readModelCounts(file: string) {
  try {
    const raw = await readJsoncFile(file)
    if (!isRecord(raw)) return { recent: 0, favorite: 0, variant: 0 }
    return {
      recent: Array.isArray(raw.recent) ? raw.recent.length : 0,
      favorite: Array.isArray(raw.favorite) ? raw.favorite.length : 0,
      variant: isRecord(raw.variant) ? Object.keys(raw.variant).length : 0,
    }
  } catch {
    return { recent: 0, favorite: 0, variant: 0 }
  }
}

export async function openCodeStatus(
  options: { source?: string; home?: string; env?: NodeJS.ProcessEnv; platform?: NodeJS.Platform } = {},
): Promise<OpenCodeStatus> {
  const layout = await discoverOpenCodeLayout(options)
  const configFiles: string[] = []
  for (const name of ["opencode.json", "opencode.jsonc", "tui.json", "tui.jsonc", "service.json"]) {
    const file = await firstFile(layout.configDirs, [name])
    if (file) configFiles.push(file)
  }
  const sourceDb = await findSourceDb(layout.dataDirs)
  let sessionStats = { projects: 0, sessions: 0, messages: 0, parts: 0, sessionMessages: 0 }
  let sessionError: string | undefined
  if (sourceDb) {
    try {
      sessionStats = await readSessionSourceStats({ sourceDb })
    } catch (error) {
      sessionError = error instanceof Error ? error.message : String(error)
    }
  }
  if (layout.sessionExportFiles.length > 0) {
    try {
      const exported = await readSessionSourceStats({ exportFiles: layout.sessionExportFiles })
      sessionStats.sessions += exported.sessions
      sessionStats.messages += exported.messages
      sessionStats.parts += exported.parts
    } catch (error) {
      sessionError = error instanceof Error ? error.message : String(error)
    }
  }
  const dbStat = sourceDb ? await fs.stat(sourceDb).catch(() => undefined) : undefined

  const authFile = await firstFile([...layout.configDirs, ...layout.dataDirs], ["auth.json", "credentials.json"])
  let authEntries = 0
  let authProviders: string[] = []
  if (authFile) {
    try {
      const raw = await fs.readFile(authFile, "utf8").then((text) => JSON.parse(text) as unknown)
      if (isRecord(raw)) {
        const entries = isRecord(raw.credentials) ? raw.credentials : raw
        authProviders = Object.keys(entries).sort()
        authEntries = authProviders.length
      }
    } catch {
      authEntries = 0
    }
  }

  const prefFiles: string[] = []
  const kvFile = await firstFile(layout.stateDirs, ["kv.json"])
  if (kvFile) prefFiles.push(kvFile)
  const modelFile = await firstFile(layout.stateDirs, ["model.json"])
  if (modelFile) prefFiles.push(modelFile)
  const historyFile = await firstFile(layout.stateDirs, ["prompt-history.jsonl"])
  if (historyFile) prefFiles.push(historyFile)
  const modelCounts = modelFile ? await readModelCounts(modelFile) : { recent: 0, favorite: 0, variant: 0 }
  const promptHistory = historyFile
    ? (await fs.readFile(historyFile, "utf8").catch(() => "")).split(/\r?\n/).filter((line) => line.trim()).length
    : 0

  let historyPages = 0
  const historyDirs: string[] = []
  for (const dir of layout.browserHistoryDirs) {
    const pages = await readOpenCodeBrowserHistory(dir).catch(() => [])
    if (pages.length > 0) {
      historyDirs.push(dir)
      historyPages += pages.length
    }
  }
  let profileHistoryPages = 0
  let bookmarks = 0
  let cookies = 0
  let protectedCookies = 0
  let passkeys = 0
  const profileDirs: string[] = []
  // Lightweight profile scan for status: count history/bookmark/cookie/passkey rows without printing values.
  for (const dir of layout.browserProfileDirs) {
    const ok = await fs.stat(dir).then((info) => info.isDirectory()).catch(() => false)
    if (!ok) continue
    profileDirs.push(dir)
    const candidates = [dir, path.join(dir, "Default")]
    for (const dataDir of candidates) {
      const history = path.join(dataDir, "History")
      if (await fs.stat(history).then((info) => info.isFile()).catch(() => false)) {
        const { db, close } = await openSqliteReadOnly(history).catch(() => ({ db: undefined, close: async () => undefined }))
        if (db) {
          try {
            if (hasTable(db, "urls")) {
              const row = db.prepare("SELECT count(*) AS count FROM urls").get() as { count?: number } | undefined
              profileHistoryPages += Number(row?.count ?? 0)
            }
          } finally {
            await close()
          }
        }
      }
      const bookmarksFile = path.join(dataDir, "Bookmarks")
      if (await fs.stat(bookmarksFile).then((info) => info.isFile()).catch(() => false)) {
        try {
          const raw = await readJsoncFile(bookmarksFile)
          const count = JSON.stringify(raw).match(/"type":"url"/g)?.length ?? 0
          bookmarks += count
        } catch {
          // ignore malformed bookmarks
        }
      }
      for (const cookieFile of [path.join(dataDir, "Network", "Cookies"), path.join(dataDir, "Cookies")]) {
        if (!(await fs.stat(cookieFile).then((info) => info.isFile()).catch(() => false))) continue
        const { db, close } = await openSqliteReadOnly(cookieFile).catch(() => ({ db: undefined, close: async () => undefined }))
        if (!db) continue
        try {
          if (hasTable(db, "cookies")) {
            const cols = tableColumns(db, "cookies")
            const total = db.prepare("SELECT count(*) AS count FROM cookies").get() as { count?: number } | undefined
            cookies += Number(total?.count ?? 0)
            if (cols.has("encrypted_value")) {
              const encrypted = db
                .prepare("SELECT count(*) AS count FROM cookies WHERE length(encrypted_value) > 0")
                .get() as { count?: number } | undefined
              protectedCookies += Number(encrypted?.count ?? 0)
            }
          }
        } finally {
          await close()
        }
      }
      for (const name of ["Login Data", "Web Data"]) {
        const file = path.join(dataDir, name)
        if (!(await fs.stat(file).then((info) => info.isFile()).catch(() => false))) continue
        const { db, close } = await openSqliteReadOnly(file).catch(() => ({ db: undefined, close: async () => undefined }))
        if (!db) continue
        try {
          const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]
          for (const table of tables) {
            if (!/webauthn|passkey/i.test(table.name)) continue
            const row = db.prepare(`SELECT count(*) AS count FROM ${JSON.stringify(table.name)}`).get() as
              | { count?: number }
              | undefined
            passkeys += Number(row?.count ?? 0)
          }
        } finally {
          await close()
        }
      }
    }
  }

  const workspace = { toolOutput: false, repos: false, snapshot: false, worktrees: 0, projectDirectories: 0, workspaces: 0, shells: 0 }
  for (const dir of layout.dataDirs) {
    for (const name of ["tool-output", "repos", "snapshot"] as const) {
      const ok = await fs.stat(path.join(dir, name)).then((info) => info.isDirectory()).catch(() => false)
      if (!ok) continue
      if (name === "tool-output") workspace.toolOutput = true
      if (name === "repos") workspace.repos = true
      if (name === "snapshot") workspace.snapshot = true
    }
  }
  if (sourceDb) {
    const { db, close } = await openSqliteReadOnly(sourceDb).catch(() => ({ db: undefined, close: async () => undefined }))
    if (db) {
      try {
        const count = (table: string) =>
          hasTable(db, table)
            ? Number((db.prepare(`SELECT count(*) AS count FROM ${JSON.stringify(table)}`).get() as { count?: number })?.count ?? 0)
            : 0
        workspace.worktrees = count("worktree")
        workspace.projectDirectories = count("project_directory")
        workspace.workspaces = count("workspace")
        workspace.shells = count("shell")
      } finally {
        await close()
      }
    }
  }

  return {
    source: layout.source ?? "default OpenCode directories",
    layout,
    config: { files: configFiles, present: configFiles.length > 0 },
    sessions: {
      db: sourceDb,
      exists: !!sourceDb,
      ...(dbStat ? { sizeBytes: dbStat.size } : {}),
      exportFiles: layout.sessionExportFiles,
      ...sessionStats,
      ...(sessionError ? { error: sessionError } : {}),
    },
    auth: { ...(authFile ? { file: authFile } : {}), entries: authEntries, providers: authProviders },
    preferences: {
      files: prefFiles,
      ...(kvFile ? { kvKeys: await readKvCount(kvFile) } : {}),
      ...(modelFile
        ? { modelRecent: modelCounts.recent, modelFavorites: modelCounts.favorite, modelVariants: modelCounts.variant }
        : {}),
      ...(historyFile ? { promptHistory } : {}),
    },
    browser: {
      historyDirs,
      profileDirs,
      historyPages,
      profileHistoryPages,
      bookmarks,
      cookies,
      protectedCookies,
      passkeys,
    },
    workspace,
  }
}

const SECTION_ORDER: SectionName[] = ["config", "preferences", "browser", "sessions", "workspace", "auth"]

export function selectedSections(input: {
  sessions?: boolean
  config?: boolean
  auth?: boolean
  preferences?: boolean
  browser?: boolean
  workspace?: boolean
  all?: boolean
}): SectionName[] {
  const selected = new Set<SectionName>()
  for (const name of ["config", "preferences", "browser", "sessions", "workspace", "auth"] as const) {
    if (input[name]) selected.add(name)
  }
  if (input.all) {
    for (const name of ["config", "preferences", "browser", "sessions", "workspace"] as const) selected.add(name)
  }
  if (selected.size === 0) {
    for (const name of ["config", "preferences", "sessions", "workspace"] as const) selected.add(name)
  }
  return SECTION_ORDER.filter((name) => selected.has(name))
}

export async function runOpenCodeMigration(options: OpenCodeMigrationOptions): Promise<MigrationReport> {
  const layout = await discoverOpenCodeLayout({
    source: options.source,
    home: options.home,
    env: options.env,
    platform: options.platform,
  })
  const sourceDb = await findSourceDb(layout.dataDirs)
  const exportFiles = layout.sessionExportFiles
  const sections: SectionReport[] = []
  const selected = new Set(options.sections)

  const add = (section: SectionReport) => {
    sections.push(section)
  }

  if (selected.has("config")) {
    add(
      await migrateConfig({
        configDirs: layout.configDirs,
        targetConfigDir: options.targets.configDir,
        dryRun: options.dryRun,
        force: options.force,
      }),
    )
  }

  if (selected.has("preferences")) {
    add(
      await migratePreferences({
        stateDirs: layout.stateDirs,
        targetStateDir: options.targets.stateDir,
        dryRun: options.dryRun,
        force: options.force,
      }),
    )
  }

  if (selected.has("auth")) {
    let confirmed = options.yes
    if (!confirmed && options.confirmAuth) confirmed = await options.confirmAuth()
    add(
      await migrateCredentials({
        authDirs: [...layout.configDirs, ...layout.dataDirs],
        existing: options.existingAuth ?? {},
        write:
          options.writeCredential ??
          (async () => {
            throw new Error("credential writer is not configured")
          }),
        dryRun: options.dryRun,
        force: options.force,
        confirmed,
      }),
    )
  }

  if (selected.has("browser")) {
    add(
      await migrateBrowser({
        historyDirs: layout.browserHistoryDirs,
        profileDirs: layout.browserProfileDirs,
        targetUserDataDir: options.targets.userDataDir,
        dryRun: options.dryRun,
        force: options.force,
      }),
    )
  }

  if (selected.has("sessions")) {
    add(
      await migrateSessions({
        sourceDb,
        exportFiles,
        targetDb: options.targets.dbPath,
        dryRun: options.dryRun,
        force: options.force,
        onProgress: options.onProgress,
      }),
    )
  }

  if (selected.has("workspace")) {
    add(
      await migrateWorkspace({
        dataDirs: layout.dataDirs,
        targetDataDir: options.targets.dataDir,
        sourceDb,
        targetDb: options.targets.dbPath,
        dryRun: options.dryRun,
        force: options.force,
      }),
    )
  }

  const totals = sections.reduce(
    (acc, section) => {
      acc.imported += section.imported
      acc.skipped += section.skipped
      acc.failed += section.failed
      return acc
    },
    { imported: 0, skipped: 0, failed: 0 },
  )

  return {
    source: layout.source ?? "default OpenCode directories",
    dryRun: options.dryRun,
    sections,
    totals,
  }
}

export function formatMigrationReport(report: MigrationReport) {
  const lines: string[] = []
  lines.push(`OpenCode migration (${report.dryRun ? "dry-run" : "applied"}) from ${report.source}`)
  for (const section of report.sections) {
    lines.push(
      `  ${section.section}: ${section.status} (imported=${section.imported} skipped=${section.skipped} failed=${section.failed})`,
    )
    for (const item of section.items) {
      const count = item.count !== undefined ? ` [${item.count}]` : ""
      lines.push(`    - ${item.name}: ${item.status}${count}${item.detail ? ` (${item.detail})` : ""}`)
    }
    for (const note of section.notes) lines.push(`    note: ${note}`)
  }
  lines.push(`  totals: imported=${report.totals.imported} skipped=${report.totals.skipped} failed=${report.totals.failed}`)
  return lines.join("\n") + "\n"
}

export function formatStatus(status: OpenCodeStatus) {
  const lines: string[] = []
  lines.push(`OpenCode source: ${status.source}`)
  lines.push(`  config files: ${status.config.files.length ? status.config.files.join(", ") : "none"}`)
  if (status.sessions.exists) {
    lines.push(
      `  database: ${status.sessions.db} (${status.sessions.sizeBytes ? formatBytes(status.sessions.sizeBytes) : "?"}) sessions=${status.sessions.sessions} messages=${status.sessions.messages} parts=${status.sessions.parts} projects=${status.sessions.projects} session_messages=${status.sessions.sessionMessages}`,
    )
  } else if (status.sessions.exportFiles.length > 0) {
    lines.push(
      `  session exports: ${status.sessions.exportFiles.join(", ")} sessions=${status.sessions.sessions} messages=${status.sessions.messages} parts=${status.sessions.parts}`,
    )
  } else {
    lines.push("  database: none")
  }
  if (status.sessions.error) lines.push(`  session read error: ${status.sessions.error}`)
  lines.push(
    `  auth: ${status.auth.file ? `${status.auth.file} (${status.auth.entries} entries)` : "none"}${status.auth.providers.length ? ` providers=${status.auth.providers.join(",")}` : ""}`,
  )
  lines.push(
    `  preferences: ${status.preferences.files.length ? status.preferences.files.join(", ") : "none"} kv_keys=${status.preferences.kvKeys ?? 0} recent=${status.preferences.modelRecent ?? 0} favorites=${status.preferences.modelFavorites ?? 0} variants=${status.preferences.modelVariants ?? 0} prompt_history=${status.preferences.promptHistory ?? 0}`,
  )
  lines.push(
    `  browser: history_dirs=${status.browser.historyDirs.length} history_pages=${status.browser.historyPages} profiles=${status.browser.profileDirs.length} profile_pages=${status.browser.profileHistoryPages} bookmarks=${status.browser.bookmarks} cookies=${status.browser.cookies} protected_cookies=${status.browser.protectedCookies} passkeys=${status.browser.passkeys}`,
  )
  lines.push(
    `  workspace: tool_output=${status.workspace.toolOutput} repos=${status.workspace.repos} snapshots=${status.workspace.snapshot} worktrees=${status.workspace.worktrees} project_dirs=${status.workspace.projectDirectories} workspaces=${status.workspace.workspaces} shells=${status.workspace.shells}`,
  )
  return lines.join("\n") + "\n"
}
