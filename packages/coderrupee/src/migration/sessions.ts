export * as MigrationSessions from "./sessions"

import fs from "node:fs/promises"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"
import {
  emptySection,
  finalizeSection,
  hasTable,
  isRecord,
  jsonColumn,
  openSqliteReadOnly,
  pick,
  safeJsonParse,
  slugify,
  tableColumns,
  type SectionReport,
} from "./util"

type Counts = { source: number; imported: number; skipped: number; failed: number }

export type SessionImportStats = {
  projects: { imported: number; skipped: number; failed: number }
  sessions: Counts
  messages: Counts
  parts: Counts
  sessionMessages: Counts
  verificationFailures: number
}

export type SessionSourceStats = {
  sourceDb?: string
  exportFiles: string[]
  projects: number
  sessions: number
  messages: number
  parts: number
  sessionMessages: number
}

export type SessionProgress = {
  phase: "sessions" | "exports" | "done"
  sessionsDone: number
  sessionsTotal: number
  messages: number
  parts: number
}

export type SessionMigrationInput = {
  sourceDb?: string
  exportFiles?: string[]
  targetDb: string
  dryRun: boolean
  force: boolean
  batchSize?: number
  onProgress?: (progress: SessionProgress) => void
}

function zeroCounts(): Counts {
  return { source: 0, imported: 0, skipped: 0, failed: 0 }
}

function absolute(value: unknown, fallback?: unknown) {
  const text =
    typeof value === "string" && value.trim()
      ? value
      : typeof fallback === "string" && fallback.trim()
        ? fallback
        : process.cwd()
  if (path.isAbsolute(text) || /^[A-Za-z]:[\\/]/.test(text)) return text
  return path.resolve(text)
}

function normalizeModel(value: unknown): string | null {
  if (value === null || value === undefined) return null
  const parsed = safeJsonParse(value)
  if (isRecord(parsed)) {
    const id = parsed.id ?? parsed.modelID ?? parsed.model
    const providerID = parsed.providerID ?? parsed.provider
    if (typeof id === "string" && typeof providerID === "string") {
      return JSON.stringify({
        id,
        providerID,
        ...(typeof parsed.variant === "string" ? { variant: parsed.variant } : {}),
      })
    }
    return null
  }
  if (typeof parsed === "string" && parsed.includes("/")) {
    const [providerID, ...rest] = parsed.split("/")
    const id = rest.join("/")
    if (providerID && id) return JSON.stringify({ id, providerID })
  }
  return null
}

function normalizeData(value: unknown, row: Record<string, unknown>, omit: string[]) {
  const parsed = safeJsonParse(value)
  let data: unknown = parsed
  if (typeof data === "string") data = safeJsonParse(data)
  if (data === undefined || data === null) {
    const rest: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(row)) {
      if (omit.includes(key)) continue
      if (item === null || item === undefined) continue
      rest[key] = item
    }
    data = rest
  }
  if (!isRecord(data)) return undefined
  const result: Record<string, unknown> = { ...data }
  for (const key of omit) delete result[key]
  return result
}

function resolveSourceTable(db: DatabaseSync, candidates: string[]) {
  for (const candidate of candidates) {
    if (hasTable(db, candidate)) return candidate
  }
  return undefined
}

function iterateRows(db: DatabaseSync, sql: string, params: unknown[] = []): Iterable<Record<string, unknown>> {
  const stmt = db.prepare(sql)
  const bound = params as never[]
  const iterable = stmt.iterate(...bound) as unknown as Iterable<Record<string, unknown>> | undefined
  if (iterable) return iterable
  return stmt.all(...bound) as unknown as Record<string, unknown>[]
}

async function readSourceDbCounts(sourceDb: string) {
  const { db, close } = await openSqliteReadOnly(sourceDb)
  try {
    const sessionTable = resolveSourceTable(db, ["session", "sessions"])
    const messageTable = resolveSourceTable(db, ["message", "messages"])
    const partTable = resolveSourceTable(db, ["part", "parts"])
    const sessionMessageTable = resolveSourceTable(db, ["session_message"])
    const projectTable = resolveSourceTable(db, ["project", "projects"])
    const count = (table: string | undefined) => {
      if (!table) return 0
      const row = db.prepare(`SELECT count(*) AS count FROM ${JSON.stringify(table)}`).get() as
        | { count?: number | bigint }
        | undefined
      return Number(row?.count ?? 0)
    }
    return {
      projects: count(projectTable),
      sessions: count(sessionTable),
      messages: count(messageTable),
      parts: count(partTable),
      sessionMessages: count(sessionMessageTable),
    }
  } finally {
    await close()
  }
}

function parseExportSessions(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw
  if (!isRecord(raw)) return []
  if (Array.isArray(raw.sessions)) return raw.sessions
  if (Array.isArray(raw.data)) return raw.data
  if (isRecord(raw.data) && (raw.data.info || raw.data.session)) return [raw.data]
  if (raw.info || raw.session) return [raw]
  return []
}

function exportSessionInfo(entry: unknown): Record<string, unknown> | undefined {
  if (!isRecord(entry)) return undefined
  const info = entry.info ?? entry.session
  return isRecord(info) ? info : undefined
}

async function readExportCounts(exportFiles: string[]) {
  let sessions = 0
  let messages = 0
  let parts = 0
  for (const file of exportFiles) {
    const raw = JSON.parse(await fs.readFile(file, "utf8")) as unknown
    for (const entry of parseExportSessions(raw)) {
      const info = exportSessionInfo(entry)
      if (!info) continue
      sessions++
      if (!isRecord(entry)) continue
      const list = Array.isArray(entry.messages) ? entry.messages : []
      messages += list.length
      for (const message of list) {
        if (!isRecord(message)) continue
        if (Array.isArray(message.parts)) parts += message.parts.length
        else if (isRecord(message.info) && Array.isArray(message.info.parts)) parts += message.info.parts.length
      }
    }
  }
  return { sessions, messages, parts }
}

export async function readSessionSourceStats(input: {
  sourceDb?: string
  exportFiles?: string[]
}): Promise<SessionSourceStats> {
  const exportFiles = input.exportFiles ?? []
  const dbCounts = input.sourceDb ? await readSourceDbCounts(input.sourceDb) : undefined
  const exportCounts = exportFiles.length ? await readExportCounts(exportFiles) : undefined
  return {
    sourceDb: input.sourceDb,
    exportFiles,
    projects: dbCounts?.projects ?? 0,
    sessions: (dbCounts?.sessions ?? 0) + (exportCounts?.sessions ?? 0),
    messages: (dbCounts?.messages ?? 0) + (exportCounts?.messages ?? 0),
    parts: (dbCounts?.parts ?? 0) + (exportCounts?.parts ?? 0),
    sessionMessages: dbCounts?.sessionMessages ?? 0,
  }
}

export async function migrateSessions(input: SessionMigrationInput): Promise<SectionReport> {
  const report = emptySection("sessions", "skipped")
  const stats: SessionImportStats = {
    projects: { imported: 0, skipped: 0, failed: 0 },
    sessions: zeroCounts(),
    messages: zeroCounts(),
    parts: zeroCounts(),
    sessionMessages: zeroCounts(),
    verificationFailures: 0,
  }
  const exportFiles = input.exportFiles ?? []
  if (!input.sourceDb && exportFiles.length === 0) {
    report.notes.push("no OpenCode database or session export JSON found")
    return finalizeSection(report, input.dryRun)
  }

  const sourceStats = await readSessionSourceStats({ sourceDb: input.sourceDb, exportFiles })
  stats.sessions.source = sourceStats.sessions
  stats.messages.source = sourceStats.messages
  stats.parts.source = sourceStats.parts
  stats.sessionMessages.source = sourceStats.sessionMessages

  if (input.dryRun) {
    report.imported = sourceStats.sessions
    report.skipped = 0
    report.items.push({
      name: "sessions",
      status: "dry-run",
      count: sourceStats.sessions,
      detail: `source sessions=${sourceStats.sessions} messages=${sourceStats.messages} parts=${sourceStats.parts} projects=${sourceStats.projects}`,
    })
    report.notes.push("dry-run: no session data was written")
    report.status = "dry-run"
    report.stats = stats as unknown as Record<string, unknown>
    return finalizeSection(report, true)
  }

  if (!(await fs.stat(input.targetDb).then((info) => info.isFile()).catch(() => false))) {
    report.failed++
    report.items.push({ name: "target", status: "failed", detail: `target database not found: ${input.targetDb}` })
    report.status = "failed"
    report.stats = stats as unknown as Record<string, unknown>
    return report
  }

  const target = new DatabaseSync(input.targetDb)
  target.exec("PRAGMA foreign_keys = ON")
  target.exec("PRAGMA busy_timeout = 5000")
  target.exec("PRAGMA journal_mode = WAL")

  const targetHas = {
    session: hasTable(target, "session"),
    project: hasTable(target, "project"),
    message: hasTable(target, "message"),
    part: hasTable(target, "part"),
    sessionMessage: hasTable(target, "session_message"),
  }
  if (!targetHas.session || !targetHas.project) {
    target.close()
    report.failed++
    report.items.push({ name: "target", status: "failed", detail: "target database has no session schema" })
    report.status = "failed"
    report.stats = stats as unknown as Record<string, unknown>
    return report
  }

  const targetCols = {
    project: tableColumns(target, "project"),
    session: tableColumns(target, "session"),
    message: targetHas.message ? tableColumns(target, "message") : new Set<string>(),
    part: targetHas.part ? tableColumns(target, "part") : new Set<string>(),
    sessionMessage: targetHas.sessionMessage ? tableColumns(target, "session_message") : new Set<string>(),
  }

  const insertRow = (table: string, cols: Set<string>, values: Record<string, unknown>, conflict: "ignore" | "replace") => {
    const keys = Object.keys(values).filter((key) => cols.has(key))
    if (keys.length === 0) return 0
    const sql = `INSERT INTO ${JSON.stringify(table)} (${keys.map((key) => JSON.stringify(key)).join(", ")}) VALUES (${keys.map(() => "?").join(", ")}) ${
      conflict === "ignore"
        ? "ON CONFLICT(id) DO NOTHING"
        : `ON CONFLICT(id) DO UPDATE SET ${keys
            .filter((key) => key !== "id")
            .map((key) => `${JSON.stringify(key)} = excluded.${JSON.stringify(key)}`)
            .join(", ")}`
    }`
    const result = target.prepare(sql).run(...keys.map((key) => (values[key] ?? null) as never))
    return Number(result.changes ?? 0)
  }

  const projectExists = (id: string) =>
    !!(
      target.prepare("SELECT 1 AS found FROM project WHERE id = ?").get(id) as
        | { found?: number }
        | undefined
    )

  const ensureProject = (id: string, directory: string | undefined, sourceProjects: Map<string, Record<string, unknown>>) => {
    if (!id || projectExists(id)) return
    const source = sourceProjects.get(id) ?? {}
    const now = Date.now()
    const worktree = absolute(pick(source, "worktree", "directory"), directory)
    let sandboxes: string = "[]"
    const rawSandboxes = pick(source, "sandboxes")
    if (typeof rawSandboxes === "string") {
      const parsed = safeJsonParse(rawSandboxes)
      if (Array.isArray(parsed)) sandboxes = JSON.stringify(parsed.filter((item) => typeof item === "string"))
    } else if (Array.isArray(rawSandboxes)) {
      sandboxes = JSON.stringify(rawSandboxes.filter((item) => typeof item === "string"))
    }
    const values: Record<string, unknown> = {
      id,
      worktree,
      vcs: pick(source, "vcs") ?? null,
      name: pick(source, "name") ?? null,
      icon_url: pick(source, "icon_url", "iconUrl") ?? null,
      icon_url_override: pick(source, "icon_url_override", "iconUrlOverride") ?? null,
      icon_color: pick(source, "icon_color", "iconColor") ?? null,
      time_created: pick(source, "time_created", "timeCreated") ?? now,
      time_updated: pick(source, "time_updated", "timeUpdated") ?? now,
      time_initialized: pick(source, "time_initialized", "timeInitialized") ?? null,
      sandboxes,
      commands: jsonColumn(pick(source, "commands")),
    }
    try {
      const changes = insertRow("project", targetCols.project, values, "ignore")
      if (changes > 0) stats.projects.imported++
      else stats.projects.skipped++
    } catch {
      stats.projects.failed++
    }
  }

  const ensureProjectFromDirectory = (projectId: string, directory: string) => {
    if (!projectId || projectExists(projectId)) return
    ensureProject(projectId, directory, new Map())
  }

  const insertSession = (row: Record<string, unknown>, force: boolean) => {
    const changes = insertRow("session", targetCols.session, row, force ? "replace" : "ignore")
    return changes
  }

  const insertMessage = (
    id: string,
    sessionID: string,
    timeCreated: number,
    timeUpdated: number,
    data: Record<string, unknown>,
    force: boolean,
  ) => {
    if (!targetHas.message) return 0
    return insertRow(
      "message",
      targetCols.message,
      { id, session_id: sessionID, time_created: timeCreated, time_updated: timeUpdated, data: JSON.stringify(data) },
      force ? "replace" : "ignore",
    )
  }

  const insertPart = (
    id: string,
    messageID: string,
    sessionID: string,
    timeCreated: number,
    timeUpdated: number,
    data: Record<string, unknown>,
    force: boolean,
  ) => {
    if (!targetHas.part) return 0
    return insertRow(
      "part",
      targetCols.part,
      {
        id,
        message_id: messageID,
        session_id: sessionID,
        time_created: timeCreated,
        time_updated: timeUpdated,
        data: JSON.stringify(data),
      },
      force ? "replace" : "ignore",
    )
  }

  const insertSessionMessage = (row: Record<string, unknown>, force: boolean) => {
    if (!targetHas.sessionMessage) return 0
    return insertRow("session_message", targetCols.sessionMessage, row, force ? "replace" : "ignore")
  }

  try {
    if (input.sourceDb) {
      const source = await openSqliteReadOnly(input.sourceDb)
      const db = source.db
      try {
        const sessionTable = resolveSourceTable(db, ["session", "sessions"])
        const messageTable = resolveSourceTable(db, ["message", "messages"])
        const partTable = resolveSourceTable(db, ["part", "parts"])
        const sessionMessageTable = resolveSourceTable(db, ["session_message"])
        const projectTable = resolveSourceTable(db, ["project", "projects"])
        if (!sessionTable) {
          report.notes.push("source database has no session table")
        } else {
          const sourceProjects = new Map<string, Record<string, unknown>>()
          if (projectTable) {
            for (const row of iterateRows(db, `SELECT * FROM ${JSON.stringify(projectTable)}`)) {
              const id = pick<string>(row, "id", "project_id", "projectID")
              if (typeof id === "string") sourceProjects.set(id, row)
            }
          }
          const messageCols = messageTable ? tableColumns(db, messageTable) : new Set<string>()
          const partCols = partTable ? tableColumns(db, partTable) : new Set<string>()
          const messageSessionCol = messageCols.has("session_id")
            ? "session_id"
            : messageCols.has("sessionID")
              ? "sessionID"
              : undefined
          const partMessageCol = partCols.has("message_id")
            ? "message_id"
            : partCols.has("messageID")
              ? "messageID"
              : undefined
          const partSessionCol = partCols.has("session_id")
            ? "session_id"
            : partCols.has("sessionID")
              ? "sessionID"
              : undefined
          const partHasSession = !!partSessionCol
          const sourceSessions = iterateRows(db, `SELECT * FROM ${JSON.stringify(sessionTable)} ORDER BY rowid`)
          const total = sourceStats.sessions
          let done = 0
          const batchSize = input.batchSize ?? 50

          const targetHasMessages = (sessionID: string) => {
            if (!targetHas.message) return false
            return !!(
              target
                .prepare("SELECT 1 AS found FROM message WHERE session_id = ? LIMIT 1")
                .get(sessionID) as { found?: number } | undefined
            )
          }

          for (const row of sourceSessions) {
            done++
            const id = pick<string>(row, "id", "session_id", "sessionID")
            if (typeof id !== "string" || !id) {
              stats.sessions.failed++
              continue
            }
            const rawSummary = pick(row, "summary")
            const summary = isRecord(rawSummary) ? rawSummary : undefined
            const rawModel = pick(row, "model")
            const directory = absolute(pick(row, "directory", "dir"), pick(sourceProjects.get(String(pick(row, "project_id", "projectID") ?? "global")), "worktree"))
            const title = String(pick(row, "title", "name") ?? "Untitled")
            const timeCreated = Number(pick(row, "time_created", "timeCreated", "created_at", "createdAt") ?? Date.now())
            const timeUpdated = Number(pick(row, "time_updated", "timeUpdated", "updated_at", "updatedAt") ?? timeCreated)
            const projectID = String(pick(row, "project_id", "projectID") ?? "global")
            const sessionRow: Record<string, unknown> = {
              id,
              project_id: projectID,
              workspace_id: pick(row, "workspace_id", "workspaceID") ?? null,
              parent_id: pick(row, "parent_id", "parentID") ?? null,
              slug: pick(row, "slug") ?? slugify(title || id),
              directory,
              path: pick(row, "path") ?? null,
              title,
              version: String(pick(row, "version") ?? "0.0.0"),
              share_url: null,
              summary_additions: pick(row, "summary_additions", "summaryAdditions") ?? summary?.additions ?? null,
              summary_deletions: pick(row, "summary_deletions", "summaryDeletions") ?? summary?.deletions ?? null,
              summary_files: pick(row, "summary_files", "summaryFiles") ?? summary?.files ?? null,
              summary_diffs: jsonColumn(pick(row, "summary_diffs", "summaryDiffs") ?? summary?.diffs),
              metadata: jsonColumn(pick(row, "metadata")),
              cost: pick(row, "cost") ?? 0,
              tokens_input: pick(row, "tokens_input", "tokensInput") ?? 0,
              tokens_output: pick(row, "tokens_output", "tokensOutput") ?? 0,
              tokens_reasoning: pick(row, "tokens_reasoning", "tokensReasoning") ?? 0,
              tokens_cache_read: pick(row, "tokens_cache_read", "tokensCacheRead") ?? 0,
              tokens_cache_write: pick(row, "tokens_cache_write", "tokensCacheWrite") ?? 0,
              revert: jsonColumn(pick(row, "revert")),
              permission: jsonColumn(pick(row, "permission")),
              session_permissions: jsonColumn(pick(row, "session_permissions", "permissions")),
              agent: pick(row, "agent") ?? null,
              model: normalizeModel(rawModel),
              time_created: timeCreated,
              time_updated: timeUpdated,
              time_compacting: pick(row, "time_compacting", "timeCompacting") ?? null,
              time_viewed: pick(row, "time_viewed", "timeViewed") ?? null,
              time_archived: pick(row, "time_archived", "timeArchived") ?? null,
            }

            const existing = !!(
              target.prepare("SELECT 1 AS found FROM session WHERE id = ?").get(id) as
                | { found?: number }
                | undefined
            )
            const importChildren = !existing || input.force || !targetHasMessages(id)

            try {
              target.exec("BEGIN IMMEDIATE")
              ensureProject(projectID, directory, sourceProjects)
              let sessionInserted = 0
              if (!existing || input.force) {
                sessionInserted = insertSession(sessionRow, input.force)
              }
              if (sessionInserted > 0) stats.sessions.imported++
              else stats.sessions.skipped++

              if (!importChildren) {
                // Existing session with existing messages: count its children as skipped without rewriting.
                if (messageTable && messageSessionCol) {
                  const msgCount = db.prepare(`SELECT count(*) AS count FROM ${JSON.stringify(messageTable)} WHERE ${messageSessionCol} = ?`).get(id) as { count?: number } | undefined
                  stats.messages.skipped += Number(msgCount?.count ?? 0)
                }
                if (partTable && partSessionCol) {
                  const partCount = db.prepare(`SELECT count(*) AS count FROM ${JSON.stringify(partTable)} WHERE ${partSessionCol} = ?`).get(id) as { count?: number } | undefined
                  stats.parts.skipped += Number(partCount?.count ?? 0)
                }
                if (sessionMessageTable) {
                  const smCount = db.prepare(`SELECT count(*) AS count FROM ${JSON.stringify(sessionMessageTable)} WHERE session_id = ?`).get(id) as { count?: number } | undefined
                  stats.sessionMessages.skipped += Number(smCount?.count ?? 0)
                }
                target.exec("COMMIT")
              } else {
                let sourceMessages = 0
                let sourceParts = 0
                let sourceSessionMessages = 0
                if (messageTable && targetHas.message) {
                  const msgSql = messageSessionCol
                    ? `SELECT * FROM ${JSON.stringify(messageTable)} WHERE ${messageSessionCol} = ? ORDER BY rowid`
                    : `SELECT * FROM ${JSON.stringify(messageTable)} ORDER BY rowid`
                  for (const msg of iterateRows(db, msgSql, messageSessionCol ? [id] : [])) {
                    if (!messageSessionCol && String(pick(msg, "session_id", "sessionID") ?? "") !== id) continue
                    const messageID = pick<string>(msg, "id", "message_id", "messageID")
                    if (typeof messageID !== "string" || !messageID) {
                      stats.messages.failed++
                      continue
                    }
                    sourceMessages++
                    const data = normalizeData(pick(msg, "data"), msg, [
                      "id",
                      "session_id",
                      "sessionID",
                      "time_created",
                      "time_updated",
                    ])
                    if (!data) {
                      stats.messages.failed++
                      continue
                    }
                    const msgCreated = Number(pick(msg, "time_created", "timeCreated") ?? (isRecord(data.time) ? data.time.created : undefined) ?? timeCreated)
                    const msgUpdated = Number(pick(msg, "time_updated", "timeUpdated") ?? (isRecord(data.time) ? data.time.updated : undefined) ?? msgCreated)
                    try {
                      const changes = insertMessage(messageID, id, msgCreated, msgUpdated, data, input.force)
                      if (changes > 0) stats.messages.imported++
                      else stats.messages.skipped++
                    } catch {
                      stats.messages.failed++
                    }

                    if (partTable && targetHas.part) {
                      const partSql = partMessageCol
                        ? `SELECT * FROM ${JSON.stringify(partTable)} WHERE ${partMessageCol} = ? ORDER BY rowid`
                        : partSessionCol
                          ? `SELECT * FROM ${JSON.stringify(partTable)} WHERE ${partSessionCol} = ? ORDER BY rowid`
                          : `SELECT * FROM ${JSON.stringify(partTable)} ORDER BY rowid`
                      const partParams = partMessageCol ? [messageID] : partSessionCol ? [id] : []
                      for (const part of iterateRows(db, partSql, partParams)) {
                        if (!partMessageCol && String(pick(part, "message_id", "messageID") ?? "") !== messageID) continue
                        const partID = pick<string>(part, "id", "part_id", "partID")
                        if (typeof partID !== "string" || !partID) {
                          stats.parts.failed++
                          continue
                        }
                        sourceParts++
                        const partData = normalizeData(pick(part, "data"), part, [
                          "id",
                          "message_id",
                          "messageID",
                          "session_id",
                          "sessionID",
                          "time_created",
                          "time_updated",
                        ])
                        if (!partData) {
                          stats.parts.failed++
                          continue
                        }
                        const partCreated = Number(pick(part, "time_created", "timeCreated") ?? (isRecord(partData.time) ? partData.time.start : undefined) ?? msgCreated)
                        const partUpdated = Number(pick(part, "time_updated", "timeUpdated") ?? (isRecord(partData.time) ? partData.time.end : undefined) ?? partCreated)
                        try {
                          const changes = insertPart(partID, messageID, id, partCreated, partUpdated, partData, input.force)
                          if (changes > 0) stats.parts.imported++
                          else stats.parts.skipped++
                        } catch {
                          stats.parts.failed++
                        }
                      }
                    }
                  }
                }
                if (sessionMessageTable && targetHas.sessionMessage) {
                  for (const sm of iterateRows(
                    db,
                    `SELECT * FROM ${JSON.stringify(sessionMessageTable)} WHERE session_id = ? ORDER BY seq, id`,
                    [id],
                  )) {
                    const smID = pick<string>(sm, "id")
                    if (typeof smID !== "string" || !smID) {
                      stats.sessionMessages.failed++
                      continue
                    }
                    sourceSessionMessages++
                    const data = normalizeData(pick(sm, "data"), sm, ["id", "session_id", "type", "seq", "time_created", "time_updated"])
                    if (!data) {
                      stats.sessionMessages.failed++
                      continue
                    }
                    const values: Record<string, unknown> = {
                      id: smID,
                      session_id: id,
                      type: pick(sm, "type") ?? "user",
                      seq: pick(sm, "seq") ?? 0,
                      time_created: pick(sm, "time_created", "timeCreated") ?? timeCreated,
                      time_updated: pick(sm, "time_updated", "timeUpdated") ?? timeUpdated,
                      data: JSON.stringify(data),
                    }
                    try {
                      const changes = insertSessionMessage(values, input.force)
                      if (changes > 0) stats.sessionMessages.imported++
                      else stats.sessionMessages.skipped++
                    } catch {
                      stats.sessionMessages.failed++
                    }
                  }
                }
                target.exec("COMMIT")

                // Verify what landed for this session against what the source holds.
                if (messageTable && targetHas.message) {
                  const srcMsgCount = messageSessionCol
                    ? (db
                        .prepare(`SELECT count(*) AS count FROM ${JSON.stringify(messageTable)} WHERE ${messageSessionCol} = ?`)
                        .get(id) as { count?: number } | undefined)
                    : { count: sourceMessages }
                  const dstMsgCount = target
                    .prepare("SELECT count(*) AS count FROM message WHERE session_id = ?")
                    .get(id) as { count?: number } | undefined
                  const srcPartsCount =
                    partTable && partSessionCol
                      ? (db.prepare(`SELECT count(*) AS count FROM ${JSON.stringify(partTable)} WHERE ${partSessionCol} = ?`).get(id) as { count?: number } | undefined)?.count
                      : sourceParts
                  const dstPartsCount = targetHas.part
                    ? (target.prepare("SELECT count(*) AS count FROM part WHERE session_id = ?").get(id) as { count?: number } | undefined)?.count
                    : 0
                  if (
                    Number(srcMsgCount?.count ?? 0) !== Number(dstMsgCount?.count ?? 0) ||
                    Number(srcPartsCount ?? 0) !== Number(dstPartsCount ?? 0)
                  ) {
                    stats.verificationFailures++
                  }
                }
                void sourceMessages
                void sourceSessionMessages
              }
            } catch (error) {
              try {
                target.exec("ROLLBACK")
              } catch {
                // transaction already closed
              }
              stats.sessions.failed++
              if (report.notes.length < 20) {
                report.notes.push(
                  `session ${id} failed: ${(error instanceof Error ? error.message : String(error)).slice(0, 200)}`,
                )
              }
            }

            if (done % batchSize === 0 || done === total) {
              input.onProgress?.({
                phase: "sessions",
                sessionsDone: done,
                sessionsTotal: total,
                messages: stats.messages.imported,
                parts: stats.parts.imported,
              })
            }
          }
        }
      } finally {
        await source.close()
      }
    }

    // Session export JSON files (single export or arrays of exports).
    if (exportFiles.length > 0) {
      let exportSessionsDone = 0
      for (const file of exportFiles) {
        let raw: unknown
        try {
          raw = JSON.parse(await fs.readFile(file, "utf8")) as unknown
        } catch (error) {
          stats.sessions.failed++
          report.notes.push(
            `export ${path.basename(file)} failed: ${(error instanceof Error ? error.message : String(error)).slice(0, 160)}`,
          )
          continue
        }
        const entries = parseExportSessions(raw)
        for (const entry of entries) {
          exportSessionsDone++
          const info = exportSessionInfo(entry)
          if (!info) {
            stats.sessions.failed++
            continue
          }
          const id = pick<string>(info, "id")
          if (typeof id !== "string" || !id) {
            stats.sessions.failed++
            continue
          }
          const directory = absolute(pick(info, "directory", "dir"), "/")
          const title = String(pick(info, "title", "name") ?? "Untitled")
          const time = isRecord(info.time) ? info.time : {}
          const timeCreated = Number(pick(info, "time_created", "timeCreated") ?? time.created ?? Date.now())
          const timeUpdated = Number(pick(info, "time_updated", "timeUpdated") ?? time.updated ?? timeCreated)
          const projectID = String(pick(info, "projectID", "project_id") ?? "global")
          const summary = isRecord(info.summary) ? info.summary : undefined
          const sessionRow: Record<string, unknown> = {
            id,
            project_id: projectID,
            workspace_id: pick(info, "workspaceID", "workspace_id") ?? null,
            parent_id: pick(info, "parentID", "parent_id") ?? null,
            slug: pick(info, "slug") ?? slugify(title || id),
            directory,
            path: pick(info, "path") ?? null,
            title,
            version: String(pick(info, "version") ?? "0.0.0"),
            share_url: null,
            summary_additions: summary?.additions ?? null,
            summary_deletions: summary?.deletions ?? null,
            summary_files: summary?.files ?? null,
            summary_diffs: jsonColumn(summary?.diffs),
            metadata: jsonColumn(pick(info, "metadata")),
            cost: pick(info, "cost") ?? 0,
            tokens_input: isRecord(info.tokens) ? info.tokens.input : 0,
            tokens_output: isRecord(info.tokens) ? info.tokens.output : 0,
            tokens_reasoning: isRecord(info.tokens) ? info.tokens.reasoning : 0,
            tokens_cache_read: isRecord(info.tokens) && isRecord(info.tokens.cache) ? info.tokens.cache.read : 0,
            tokens_cache_write: isRecord(info.tokens) && isRecord(info.tokens.cache) ? info.tokens.cache.write : 0,
            revert: jsonColumn(pick(info, "revert")),
            permission: jsonColumn(pick(info, "permission")),
            session_permissions: jsonColumn(pick(info, "permissions")),
            agent: pick(info, "agent") ?? null,
            model: normalizeModel(pick(info, "model")),
            time_created: timeCreated,
            time_updated: timeUpdated,
            time_compacting: time.compacting ?? null,
            time_viewed: time.viewed ?? null,
            time_archived: time.archived ?? null,
          }
          const existing = !!(
            target.prepare("SELECT 1 AS found FROM session WHERE id = ?").get(id) as
              | { found?: number }
              | undefined
          )
          try {
            target.exec("BEGIN IMMEDIATE")
            ensureProjectFromDirectory(projectID, directory)
            if (!existing || input.force) {
              const changes = insertSession(sessionRow, input.force)
              if (changes > 0) stats.sessions.imported++
              else stats.sessions.skipped++
            } else {
              stats.sessions.skipped++
            }
            const list = isRecord(entry) && Array.isArray(entry.messages) ? entry.messages : []
            if (!existing || input.force) {
              for (const message of list) {
                if (!isRecord(message)) continue
                const msgInfo = isRecord(message.info) ? message.info : message
                const messageID = pick<string>(msgInfo, "id")
                if (typeof messageID !== "string" || !messageID) {
                  stats.messages.failed++
                  continue
                }
                const msgData = normalizeData(msgInfo, msgInfo, ["id", "sessionID", "session_id", "parts"])
                if (!msgData) {
                  stats.messages.failed++
                  continue
                }
                const msgTime = isRecord(msgInfo.time) ? msgInfo.time : {}
                const msgCreated = Number(msgTime.created ?? timeCreated)
                const msgUpdated = Number(msgTime.updated ?? msgCreated)
                const msgChanges = insertMessage(messageID, id, msgCreated, msgUpdated, msgData, input.force)
                if (msgChanges > 0) stats.messages.imported++
                else stats.messages.skipped++
                const parts = Array.isArray(message.parts)
                  ? message.parts
                  : Array.isArray(msgInfo.parts)
                    ? msgInfo.parts
                    : []
                for (const part of parts) {
                  if (!isRecord(part)) continue
                  const partID = pick<string>(part, "id")
                  if (typeof partID !== "string" || !partID) {
                    stats.parts.failed++
                    continue
                  }
                  const partData = normalizeData(part, part, ["id", "sessionID", "session_id", "messageID", "message_id"])
                  if (!partData) {
                    stats.parts.failed++
                    continue
                  }
                  const partTime = isRecord(part.time) ? part.time : {}
                  const partCreated = Number(partTime.start ?? msgCreated)
                  const partUpdated = Number(partTime.end ?? partCreated)
                  const partChanges = insertPart(partID, messageID, id, partCreated, partUpdated, partData, input.force)
                  if (partChanges > 0) stats.parts.imported++
                  else stats.parts.skipped++
                }
              }
            } else {
              stats.messages.skipped += list.length
            }
            target.exec("COMMIT")
          } catch (error) {
            try {
              target.exec("ROLLBACK")
            } catch {
              // transaction already closed
            }
            stats.sessions.failed++
            report.notes.push(
              `export session ${id} failed: ${(error instanceof Error ? error.message : String(error)).slice(0, 160)}`,
            )
          }
        }
      }
      input.onProgress?.({
        phase: "exports",
        sessionsDone: exportSessionsDone,
        sessionsTotal: exportSessionsDone,
        messages: stats.messages.imported,
        parts: stats.parts.imported,
      })
    }
  } finally {
    target.close()
  }

  input.onProgress?.({
    phase: "done",
    sessionsDone: stats.sessions.imported + stats.sessions.skipped,
    sessionsTotal: stats.sessions.source,
    messages: stats.messages.imported,
    parts: stats.parts.imported,
  })

  report.imported = stats.sessions.imported
  report.skipped = stats.sessions.skipped + stats.messages.skipped + stats.parts.skipped
  report.failed =
    stats.sessions.failed +
    stats.messages.failed +
    stats.parts.failed +
    stats.sessionMessages.failed +
    stats.projects.failed +
    stats.verificationFailures

  report.items.push(
    { name: "projects", status: stats.projects.failed > 0 ? "failed" : stats.projects.imported > 0 ? "imported" : "skipped", count: stats.projects.imported },
    {
      name: "sessions",
      status: stats.sessions.failed > 0 ? "failed" : stats.sessions.imported > 0 ? "imported" : "skipped",
      count: stats.sessions.imported,
      detail: `source=${stats.sessions.source} imported=${stats.sessions.imported} skipped=${stats.sessions.skipped} failed=${stats.sessions.failed}`,
    },
    {
      name: "messages",
      status: stats.messages.failed > 0 ? "failed" : stats.messages.imported > 0 ? "imported" : "skipped",
      count: stats.messages.imported,
      detail: `imported=${stats.messages.imported} skipped=${stats.messages.skipped} failed=${stats.messages.failed}`,
    },
    {
      name: "parts",
      status: stats.parts.failed > 0 ? "failed" : stats.parts.imported > 0 ? "imported" : "skipped",
      count: stats.parts.imported,
      detail: `imported=${stats.parts.imported} skipped=${stats.parts.skipped} failed=${stats.parts.failed}`,
    },
  )
  if (stats.sessionMessages.source > 0 || stats.sessionMessages.imported > 0) {
    report.items.push({
      name: "session_messages",
      status: stats.sessionMessages.failed > 0 ? "failed" : stats.sessionMessages.imported > 0 ? "imported" : "skipped",
      count: stats.sessionMessages.imported,
      detail: `imported=${stats.sessionMessages.imported} skipped=${stats.sessionMessages.skipped} failed=${stats.sessionMessages.failed}`,
    })
  }
  if (stats.verificationFailures > 0) {
    report.notes.push(`${stats.verificationFailures} session(s) had message/part count mismatches after import`)
  }
  report.status = report.failed > 0 ? "failed" : stats.sessions.imported + stats.messages.imported + stats.parts.imported > 0 ? "imported" : "skipped"
  report.stats = stats as unknown as Record<string, unknown>
  return report
}
