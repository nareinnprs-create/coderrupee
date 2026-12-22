export * as MigrationWorkspace from "./workspace"

import fs from "node:fs/promises"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"
import {
  copyTree,
  emptySection,
  finalizeSection,
  formatBytes,
  hasTable,
  openSqliteReadOnly,
  pick,
  tableColumns,
  type SectionReport,
} from "./util"

function absolute(value: unknown, fallback: string) {
  const text = typeof value === "string" && value.trim() ? value : fallback
  if (path.isAbsolute(text) || /^[A-Za-z]:[\\/]/.test(text)) return text
  return path.resolve(text)
}

function tableCount(db: DatabaseSync, table: string) {
  if (!hasTable(db, table)) return 0
  const row = db.prepare(`SELECT count(*) AS count FROM ${JSON.stringify(table)}`).get() as
    | { count?: number | bigint }
    | undefined
  return Number(row?.count ?? 0)
}

function targetProjectIds(target: DatabaseSync) {
  const rows = target.prepare("SELECT id FROM project").all() as { id?: string }[]
  return new Set(rows.map((row) => row.id).filter((id): id is string => typeof id === "string"))
}

function insertIgnore(target: DatabaseSync, table: string, cols: Set<string>, values: Record<string, unknown>) {
  const keys = Object.keys(values).filter((key) => cols.has(key))
  if (keys.length === 0) return 0
  const sql = `INSERT OR IGNORE INTO ${JSON.stringify(table)} (${keys.map((key) => JSON.stringify(key)).join(", ")}) VALUES (${keys.map(() => "?").join(", ")})`
  const result = target.prepare(sql).run(...keys.map((key) => (values[key] ?? null) as never))
  return Number(result.changes ?? 0)
}

export type WorkspaceMigrationInput = {
  dataDirs: string[]
  targetDataDir: string
  sourceDb?: string
  targetDb?: string
  dryRun: boolean
  force: boolean
}

/**
 * Copies OpenCode's local workspace artifacts (tool output, repository cache,
 * git snapshot stores) and imports workspace/worktree/project-directory rows
 * and completed shell records where the schemas line up.
 */
export async function migrateWorkspace(input: WorkspaceMigrationInput): Promise<SectionReport> {
  const report = emptySection("workspace", "skipped")
  const notes = report.notes
  const stats = {
    toolOutput: { copied: 0, skipped: 0, failed: 0, bytes: 0 },
    repos: { copied: 0, skipped: 0, failed: 0, bytes: 0 },
    snapshots: { copied: 0, skipped: 0, failed: 0, bytes: 0 },
    worktrees: 0,
    projectDirectories: 0,
    workspaces: 0,
    shells: 0,
    shellsSkippedRunning: 0,
  }

  const copyKind = async (name: "tool-output" | "repos" | "snapshot", key: "toolOutput" | "repos" | "snapshots") => {
    let found = false
    for (const dir of input.dataDirs) {
      const source = path.join(dir, name)
      const ok = await fs
        .stat(source)
        .then((info) => info.isDirectory())
        .catch(() => false)
      if (!ok) continue
      found = true
      const result = await copyTree(source, path.join(input.targetDataDir, name), {
        force: input.force,
        dryRun: input.dryRun,
      })
      stats[key].copied += result.copied
      stats[key].skipped += result.skipped
      stats[key].failed += result.failed
      stats[key].bytes += result.bytes
      break
    }
    if (found) {
      const value = stats[key]
      report.items.push({
        name,
        status: value.failed > 0 ? "failed" : value.copied > 0 ? (input.dryRun ? "dry-run" : "imported") : "skipped",
        count: value.copied,
        detail: `files=${value.copied} skipped=${value.skipped} failed=${value.failed} bytes=${formatBytes(value.bytes)}`,
      })
    }
  }

  await copyKind("tool-output", "toolOutput")
  await copyKind("repos", "repos")
  await copyKind("snapshot", "snapshots")

  if (!input.sourceDb) {
    notes.push("no source database for workspace records")
  } else if (input.dryRun) {
    const { db, close } = await openSqliteReadOnly(input.sourceDb)
    try {
      stats.worktrees = tableCount(db, "worktree")
      stats.projectDirectories = tableCount(db, "project_directory")
      stats.workspaces = tableCount(db, "workspace")
      const shellCount = tableCount(db, "shell")
      if (hasTable(db, "shell")) {
        const cols = tableColumns(db, "shell")
        if (cols.has("status")) {
          const running = db.prepare("SELECT count(*) AS count FROM shell WHERE status = 'running'").get() as
            | { count?: number }
            | undefined
          stats.shellsSkippedRunning = Number(running?.count ?? 0)
          stats.shells = shellCount - stats.shellsSkippedRunning
        } else {
          stats.shells = shellCount
        }
      }
      report.items.push({
        name: "database workspace records",
        status: "dry-run",
        detail: `worktrees=${stats.worktrees} project_directories=${stats.projectDirectories} workspaces=${stats.workspaces} shells=${stats.shells} running_shells_skipped=${stats.shellsSkippedRunning}`,
      })
    } finally {
      await close()
    }
  } else if (!input.targetDb) {
    notes.push("no target database for workspace records")
  } else if (!(await fs.stat(input.targetDb).then((info) => info.isFile()).catch(() => false))) {
    notes.push("target database not found; workspace records were not imported")
  } else {
    const source = await openSqliteReadOnly(input.sourceDb)
    const target = new DatabaseSync(input.targetDb)
    try {
      target.exec("PRAGMA foreign_keys = ON")
      target.exec("PRAGMA busy_timeout = 5000")
      const projectIds = targetProjectIds(target)

      if (hasTable(source.db, "project_directory") && hasTable(target, "project_directory")) {
        const srcCols = tableColumns(source.db, "project_directory")
        const dstCols = tableColumns(target, "project_directory")
        for (const row of source.db.prepare("SELECT * FROM project_directory").all() as Record<string, unknown>[]) {
          const projectId = pick<string>(row, "project_id", "projectID")
          if (!projectId || !projectIds.has(projectId)) continue
          const directory = pick<string>(row, "directory")
          if (!directory) continue
          const changes = insertIgnore(target, "project_directory", dstCols, {
            project_id: projectId,
            directory: absolute(directory, process.cwd()),
            type: pick(row, "type") ?? "root",
            strategy: srcCols.has("strategy") ? (pick(row, "strategy") ?? null) : null,
            time_created: pick(row, "time_created", "timeCreated") ?? Date.now(),
          })
          if (changes > 0) stats.projectDirectories++
        }
      }

      if (hasTable(source.db, "worktree") && hasTable(target, "worktree")) {
        const dstCols = tableColumns(target, "worktree")
        for (const row of source.db.prepare("SELECT * FROM worktree").all() as Record<string, unknown>[]) {
          const projectId = pick<string>(row, "project_id", "projectID")
          if (!projectId || !projectIds.has(projectId)) continue
          const directory = pick<string>(row, "directory")
          if (!directory) continue
          const changes = insertIgnore(target, "worktree", dstCols, {
            project_id: projectId,
            directory: absolute(directory, process.cwd()),
            strategy: pick(row, "strategy") ?? null,
            time_created: pick(row, "time_created", "timeCreated") ?? Date.now(),
          })
          if (changes > 0) stats.worktrees++
        }
      }

      if (hasTable(source.db, "workspace") && hasTable(target, "workspace")) {
        const srcCols = tableColumns(source.db, "workspace")
        const dstCols = tableColumns(target, "workspace")
        for (const row of source.db.prepare("SELECT * FROM workspace").all() as Record<string, unknown>[]) {
          const id = pick<string>(row, "id")
          const projectId = pick<string>(row, "project_id", "projectID")
          if (!id || !projectId || !projectIds.has(projectId)) continue
          const changes = insertIgnore(target, "workspace", dstCols, {
            id,
            type: (srcCols.has("type") ? pick(row, "type") : undefined) ?? "worktree",
            name: (srcCols.has("name") ? pick(row, "name") : undefined) ?? "",
            branch: pick(row, "branch") ?? null,
            directory: pick(row, "directory") ? absolute(pick(row, "directory"), process.cwd()) : null,
            extra: pick(row, "extra") ?? null,
            project_id: projectId,
            time_used: pick(row, "time_used", "timeUsed") ?? Date.now(),
          })
          if (changes > 0) stats.workspaces++
        }
      }

      if (hasTable(source.db, "shell") && hasTable(target, "shell")) {
        const srcCols = tableColumns(source.db, "shell")
        const dstCols = tableColumns(target, "shell")
        const rows = source.db.prepare("SELECT * FROM shell").all() as Record<string, unknown>[]
        for (const row of rows) {
          const status = String(pick(row, "status") ?? "exited")
          if (status === "running") {
            stats.shellsSkippedRunning++
            continue
          }
          const id = pick<string>(row, "id")
          if (!id) continue
          const directory = pick<string>(row, "directory")
          const cwd = pick<string>(row, "cwd")
          const file = pick<string>(row, "file")
          if (!directory || !cwd || !file) continue
          const changes = insertIgnore(target, "shell", dstCols, {
            id,
            directory: absolute(directory, process.cwd()),
            status,
            command: String(pick(row, "command") ?? ""),
            cwd: absolute(cwd, process.cwd()),
            shell: String(pick(row, "shell") ?? ""),
            file: absolute(file, process.cwd()),
            pid: srcCols.has("pid") ? (pick(row, "pid") ?? null) : null,
            exit: srcCols.has("exit") ? (pick(row, "exit") ?? null) : null,
            signal: srcCols.has("signal") ? (pick(row, "signal") ?? null) : null,
            metadata: pick(row, "metadata") ?? "{}",
            time_started: pick(row, "time_started", "timeStarted") ?? Date.now(),
            time_completed: pick(row, "time_completed", "timeCompleted") ?? null,
          })
          if (changes > 0) stats.shells++
        }
      }

      report.items.push({
        name: "database workspace records",
        status:
          stats.worktrees + stats.projectDirectories + stats.workspaces + stats.shells > 0 ? "imported" : "skipped",
        detail: `worktrees=${stats.worktrees} project_directories=${stats.projectDirectories} workspaces=${stats.workspaces} shells=${stats.shells} running_shells_skipped=${stats.shellsSkippedRunning}`,
      })
      if (stats.shellsSkippedRunning > 0) {
        notes.push(`${stats.shellsSkippedRunning} running shell record(s) were not migrated`)
      }
    } finally {
      await source.close()
      target.close()
    }
  }

  const copied =
    stats.toolOutput.copied + stats.repos.copied + stats.snapshots.copied
  report.imported +=
    copied + stats.worktrees + stats.projectDirectories + stats.workspaces + stats.shells
  report.skipped +=
    stats.toolOutput.skipped + stats.repos.skipped + stats.snapshots.skipped + stats.shellsSkippedRunning
  report.failed += stats.toolOutput.failed + stats.repos.failed + stats.snapshots.failed
  report.stats = stats as unknown as Record<string, unknown>
  report.status = report.failed > 0 ? "failed" : report.imported > 0 ? "imported" : "skipped"
  return finalizeSection(report, input.dryRun)
}
