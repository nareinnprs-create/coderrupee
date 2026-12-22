export * as MigrationUtil from "./util"

import { createHash, randomUUID } from "node:crypto"
import fs from "node:fs/promises"
import { existsSync } from "node:fs"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"
import { parse, printParseErrorCode, type ParseError } from "jsonc-parser"

export type SectionName = "config" | "sessions" | "auth" | "preferences" | "browser" | "workspace"
export type ItemStatus = "imported" | "skipped" | "failed" | "dry-run"

export type MigrationItem = {
  name: string
  status: ItemStatus
  count?: number
  detail?: string
}

export type SectionReport = {
  section: SectionName
  status: ItemStatus
  imported: number
  skipped: number
  failed: number
  items: MigrationItem[]
  notes: string[]
  stats?: Record<string, unknown>
}

export type MigrationReport = {
  source: string
  dryRun: boolean
  sections: SectionReport[]
  totals: { imported: number; skipped: number; failed: number }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function emptySection(section: SectionName, status: ItemStatus = "skipped"): SectionReport {
  return { section, status, imported: 0, skipped: 0, failed: 0, items: [], notes: [] }
}

export function finalizeSection(report: SectionReport, dryRun: boolean): SectionReport {
  if (dryRun && report.status !== "failed" && report.status !== "skipped") report.status = "dry-run"
  return report
}

export function readJsonc(text: string, source: string): unknown {
  const errors: ParseError[] = []
  const data = parse(text, errors, { allowTrailingComma: true })
  if (errors.length) {
    const first = errors[0]
    throw new Error(`Invalid JSONC in ${source}: ${printParseErrorCode(first.error)} at offset ${first.offset}`)
  }
  return data
}

export async function readJsoncFile(file: string): Promise<unknown> {
  const text = await fs.readFile(file, "utf8")
  return readJsonc(text, file)
}

export async function readJsonFile(file: string): Promise<unknown> {
  const text = await fs.readFile(file, "utf8")
  return JSON.parse(text) as unknown
}

export function exists(file: string) {
  return existsSync(file)
}

export async function isFile(file: string) {
  return fs
    .stat(file)
    .then((info) => info.isFile())
    .catch(() => false)
}

export async function isDirectory(file: string) {
  return fs
    .stat(file)
    .then((info) => info.isDirectory())
    .catch(() => false)
}

export async function ensureDir(dir: string) {
  await fs.mkdir(dir, { recursive: true })
}

export function uniquePaths(paths: string[]) {
  return [...new Set(paths.map((item) => path.resolve(item)))]
}

export async function findFirstFile(dirs: string[], names: string[]) {
  for (const dir of dirs) {
    for (const name of names) {
      const candidate = path.join(dir, name)
      if (await isFile(candidate)) return candidate
    }
  }
  return undefined
}

export async function backupFile(file: string) {
  if (!(await isFile(file))) return undefined
  const backup = `${file}.opencode-migration.bak`
  if (await isFile(backup)) return backup
  await fs.copyFile(file, backup)
  return backup
}

export async function writeFileAtomic(file: string, content: string) {
  await ensureDir(path.dirname(file))
  const temp = `${file}.tmp-${process.pid}-${randomUUID()}`
  await fs.writeFile(temp, content, { mode: 0o600 })
  try {
    await fs.rename(temp, file)
  } catch {
    await fs.rm(file, { force: true }).catch(() => undefined)
    await fs.rename(temp, file)
  }
}

export async function writeJsonAtomic(file: string, value: unknown) {
  await writeFileAtomic(file, JSON.stringify(value, null, 2) + "\n")
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

export function stableId(prefix: string, value: string) {
  return `${prefix}_${createHash("sha1").update(value).digest("hex").slice(0, 16)}`
}

export function slugify(value: string) {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return slug || "session"
}

export function safeJsonParse(value: unknown): unknown {
  if (typeof value !== "string") return value
  try {
    return JSON.parse(value)
  } catch {
    return undefined
  }
}

export function jsonColumn(value: unknown): string | null {
  if (value === null || value === undefined) return null
  if (typeof value === "string") {
    const parsed = safeJsonParse(value)
    if (parsed === undefined) return null
    return typeof value === "string" ? value : JSON.stringify(parsed)
  }
  try {
    return JSON.stringify(value)
  } catch {
    return null
  }
}

export function tableColumns(db: DatabaseSync, table: string) {
  const rows = db.prepare(`PRAGMA table_info(${JSON.stringify(table)})`).all() as { name: string }[]
  return new Set(rows.map((row) => row.name))
}

export function hasTable(db: DatabaseSync, table: string) {
  const row = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(table) as { name?: string } | undefined
  return !!row?.name
}

export function tableNames(db: DatabaseSync) {
  const rows = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]
  return rows.map((row) => row.name)
}

export function sqliteCount(db: DatabaseSync, table: string) {
  if (!hasTable(db, table)) return 0
  const row = db.prepare(`SELECT count(*) AS count FROM ${JSON.stringify(table)}`).get() as
    | { count?: number | bigint }
    | undefined
  return Number(row?.count ?? 0)
}

export function pick<T = unknown>(row: Record<string, unknown> | undefined, ...names: string[]): T | undefined {
  if (!row) return undefined
  for (const name of names) {
    if (row[name] !== undefined && row[name] !== null) return row[name] as T
  }
  return undefined
}

/**
 * Opens another app's SQLite database without writing it. Falls back to a private
 * copy when a read-only open cannot see a live write-ahead log or the file is locked.
 */
export async function openSqliteReadOnly(file: string) {
  const open = (target: string) => {
    try {
      return new DatabaseSync(target, { readOnly: true })
    } catch {
      const db = new DatabaseSync(target)
      db.exec("PRAGMA query_only = ON")
      return db
    }
  }

  try {
    const db = open(file)
    try {
      db.prepare("SELECT 1").get()
      return { db, close: async () => db.close() }
    } catch (error) {
      db.close()
      throw error
    }
  } catch {
    const tempDir = path.join(process.env.TMPDIR ?? process.env.TEMP ?? "/tmp", `coderrupee-opencode-migrate-${randomUUID()}`)
    await fs.mkdir(tempDir, { recursive: true, mode: 0o700 })
    const copy = path.join(tempDir, path.basename(file))
    await fs.copyFile(file, copy)
    await Promise.all(
      ["-wal", "-shm", "-journal"].map((suffix) =>
        fs.copyFile(`${file}${suffix}`, `${copy}${suffix}`).catch(() => undefined),
      ),
    )
    const db = new DatabaseSync(copy)
    return {
      db,
      close: async () => {
        db.close()
        await fs.rm(tempDir, { recursive: true, force: true }).catch(() => undefined)
      },
    }
  }
}

export type CopyStats = { copied: number; skipped: number; failed: number; bytes: number }

/**
 * Merges a directory tree into a target, leaving files that already exist
 * unless `force` is set. Symlinks are skipped so a source cannot point outside.
 */
export async function copyTree(
  source: string,
  target: string,
  options: { force: boolean; dryRun: boolean; skip?: (relative: string) => boolean },
): Promise<CopyStats> {
  const stats: CopyStats = { copied: 0, skipped: 0, failed: 0, bytes: 0 }
  if (!(await isDirectory(source))) return stats

  const walk = async (from: string, to: string, relative: string) => {
    const entries = await fs.readdir(from, { withFileTypes: true }).catch(() => [])
    for (const entry of entries) {
      const rel = relative ? path.join(relative, entry.name) : entry.name
      if (options.skip?.(rel)) continue
      const src = path.join(from, entry.name)
      const dst = path.join(to, entry.name)
      if (entry.isSymbolicLink()) {
        stats.skipped++
        continue
      }
      if (entry.isDirectory()) {
        if (!options.dryRun) await fs.mkdir(dst, { recursive: true }).catch(() => undefined)
        await walk(src, dst, rel)
        continue
      }
      if (!entry.isFile()) {
        stats.skipped++
        continue
      }
      if (!options.force && exists(dst)) {
        stats.skipped++
        continue
      }
      try {
        const info = await fs.stat(src)
        stats.bytes += info.size
        if (options.dryRun) {
          stats.copied++
          continue
        }
        await fs.mkdir(to, { recursive: true })
        await fs.copyFile(src, dst)
        stats.copied++
      } catch {
        stats.failed++
      }
    }
  }

  await walk(source, target, "")
  return stats
}
