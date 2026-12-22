export * as MigrationBrowser from "./browser"

import fs from "node:fs/promises"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"
import {
  emptySection,
  finalizeSection,
  hasTable,
  isRecord,
  openSqliteReadOnly,
  readJsoncFile,
  stableId,
  tableColumns,
  writeJsonAtomic,
  type SectionReport,
} from "./util"
import { targetBrowserImportDir } from "./paths"

const MAX_PAGES = 50_000
const MAX_URL_LENGTH = 2_048
const MAX_TITLE_LENGTH = 200
const WINDOWS_EPOCH_MS = 11_644_473_600_000
const WINDOWS_EPOCH_SECONDS = 11_644_473_600

export type PageVisit = {
  url: string
  title: string
  visits: number
  typed: number
  visited: number
}

export type BrowserCookieExport = {
  domain: string
  name: string
  value: string
  path: string
  secure: boolean
  httpOnly: boolean
  hostOnly: boolean
  session: boolean
  expirationDate?: number
  sameSite: "unspecified" | "no_restriction" | "lax" | "strict"
}

export type CoderRupeeBookmarks = {
  bookmarks: Array<{ id: string; url: string; title: string; folderId?: string; createdAt: number }>
  folders: Array<{ id: string; name: string; createdAt: number }>
}

function pageKey(url: string) {
  if (url.length > MAX_URL_LENGTH || !URL.canParse(url)) return undefined
  const parsed = new URL(url)
  if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || parsed.username || parsed.password) return undefined
  return `${parsed.host.replace(/^www\./, "")}${parsed.pathname.replace(/\/+$/, "")}${parsed.search}${parsed.hash}`
}

function pageTitle(title: string) {
  const trimmed = title.trim()
  return trimmed.length > MAX_TITLE_LENGTH ? trimmed.slice(0, MAX_TITLE_LENGTH).replace(/[\uD800-\uDBFF]$/, "") : trimmed
}

function clampVisits(value: unknown) {
  const number = Number(value)
  if (!Number.isFinite(number)) return 0
  return Math.max(0, Math.min(10_000_000, Math.trunc(number)))
}

function clampVisited(value: unknown, now = Date.now()) {
  const number = Number(value)
  if (!Number.isFinite(number) || number <= 0) return 0
  return Math.min(Math.trunc(number), now)
}

function chromiumMs(value: unknown) {
  const micros = Number(value)
  if (!Number.isFinite(micros) || micros <= 0) return 0
  return Math.max(0, micros / 1000 - WINDOWS_EPOCH_MS)
}

function chromiumMsFromMsSince1601(value: unknown) {
  const ms = Number(value)
  if (!Number.isFinite(ms) || ms <= 0) return 0
  return Math.max(0, ms - WINDOWS_EPOCH_MS)
}

function chromiumSecondsFromSecondsSince1601(value: unknown) {
  const seconds = Number(value)
  if (!Number.isFinite(seconds) || seconds <= 0) return undefined
  return seconds - WINDOWS_EPOCH_SECONDS
}

function normalizePage(input: { url: unknown; title?: unknown; visits?: unknown; typed?: unknown; visited?: unknown }) {
  if (typeof input.url !== "string") return undefined
  const key = pageKey(input.url)
  if (!key) return undefined
  const visits = Math.max(1, clampVisits(input.visits ?? 1))
  return {
    key,
    page: {
      url: input.url,
      title: pageTitle(typeof input.title === "string" ? input.title : ""),
      visits,
      typed: clampVisits(input.typed ?? 0),
      visited: clampVisited(input.visited ?? 0),
    } satisfies PageVisit,
  }
}

function readHistoryRows(db: DatabaseSync): PageVisit[] {
  const pages: PageVisit[] = []
  if (hasTable(db, "pages")) {
    const cols = tableColumns(db, "pages")
    if (!cols.has("url")) return []
    const rows = db
      .prepare(
        `SELECT url, ${cols.has("title") ? "title" : "NULL AS title"}, ${cols.has("visits") ? "visits" : "1 AS visits"}, ${
          cols.has("typed") ? "typed" : "0 AS typed"
        }, ${cols.has("visited") ? "visited" : "0 AS visited"} FROM pages`,
      )
      .all() as Record<string, unknown>[]
    for (const row of rows) {
      const normalized = normalizePage({
        url: row.url,
        title: row.title,
        visits: row.visits,
        typed: row.typed,
        visited: row.visited,
      })
      if (normalized) pages.push(normalized.page)
    }
    return pages
  }
  for (const table of ["urls", "history"]) {
    if (!hasTable(db, table)) continue
    const cols = tableColumns(db, table)
    if (!cols.has("url")) continue
    const visitsCol = cols.has("visit_count") ? "visit_count" : cols.has("visits") ? "visits" : "1"
    const typedCol = cols.has("typed_count") ? "typed_count" : cols.has("typed") ? "typed" : "0"
    // Chromium stores microseconds since 1601, beyond JS's safe integer range; divide in SQL.
    const isChromium = cols.has("last_visit_time")
    const timeCol = isChromium
      ? "CAST(last_visit_time / 1000 AS INTEGER) AS visited"
      : cols.has("visited")
        ? "visited AS visited"
        : "0 AS visited"
    const hiddenFilter = cols.has("hidden") ? "WHERE hidden = 0" : ""
    const rows = db
      .prepare(
        `SELECT url, ${cols.has("title") ? "title" : "NULL AS title"}, ${visitsCol} AS visits, ${typedCol} AS typed, ${timeCol} FROM ${JSON.stringify(table)} ${hiddenFilter}`,
      )
      .all() as Record<string, unknown>[]
    for (const row of rows) {
      const normalized = normalizePage({
        url: row.url,
        title: row.title,
        visits: row.visits,
        typed: row.typed,
        visited: isChromium ? chromiumMsFromMsSince1601(row.visited) : row.visited,
      })
      if (normalized) pages.push(normalized.page)
    }
  }
  return pages
}

export async function readOpenCodeBrowserHistory(fileOrDir: string): Promise<PageVisit[]> {
  const stat = await fs.stat(fileOrDir).catch(() => undefined)
  if (!stat) return []
  let file: string | undefined
  if (stat.isFile()) file = fileOrDir
  else if (stat.isDirectory()) {
    const candidate = path.join(fileOrDir, "history.sqlite")
    if (await fs.stat(candidate).then((info) => info.isFile()).catch(() => false)) file = candidate
  }
  if (!file) return []
  const { db, close } = await openSqliteReadOnly(file)
  try {
    return readHistoryRows(db)
  } finally {
    await close()
  }
}

async function readChromiumHistory(file: string): Promise<PageVisit[]> {
  if (!(await fs.stat(file).then((info) => info.isFile()).catch(() => false))) return []
  const { db, close } = await openSqliteReadOnly(file)
  try {
    return readHistoryRows(db)
  } finally {
    await close()
  }
}

function chromiumSameSite(value: unknown): BrowserCookieExport["sameSite"] {
  const number = Number(value)
  if (number === 0) return "no_restriction"
  if (number === 1) return "lax"
  if (number === 2) return "strict"
  if (typeof value === "string") {
    const lower = value.toLowerCase()
    if (lower === "lax" || lower === "strict" || lower === "none" || lower === "no_restriction") {
      return lower === "none" ? "no_restriction" : (lower as BrowserCookieExport["sameSite"])
    }
  }
  return "unspecified"
}

async function readChromiumCookies(file: string) {
  const result = { cookies: [] as BrowserCookieExport[], protected: 0, failed: 0 }
  if (!(await fs.stat(file).then((info) => info.isFile()).catch(() => false))) return result
  const { db, close } = await openSqliteReadOnly(file)
  try {
    if (!hasTable(db, "cookies")) return result
    const cols = tableColumns(db, "cookies")
    if (!cols.has("host_key") || !cols.has("name")) return result
    const rows = db
      .prepare(
        `SELECT host_key, name, ${cols.has("value") ? "value" : "'' AS value"}, ${cols.has("path") ? "path" : "'/' AS path"}, ${
          cols.has("expires_utc") ? "CAST(expires_utc / 1000000 AS INTEGER) AS expires_utc" : "0 AS expires_utc"
        }, ${cols.has("is_secure") ? "is_secure" : "0 AS is_secure"}, ${
          cols.has("is_httponly") ? "is_httponly" : "0 AS is_httponly"
        }, ${cols.has("samesite") ? "samesite" : "-1 AS samesite"}, ${
          cols.has("encrypted_value") ? "encrypted_value" : "NULL AS encrypted_value"
        } FROM cookies`,
      )
      .all() as Record<string, unknown>[]
    for (const row of rows) {
      const host = typeof row.host_key === "string" ? row.host_key : ""
      const name = typeof row.name === "string" ? row.name : ""
      if (!host || (!name && !row.value)) {
        result.failed++
        continue
      }
      const encrypted = row.encrypted_value
      const hasEncrypted =
        (typeof encrypted === "string" && encrypted.length > 0) ||
        (encrypted instanceof Uint8Array && encrypted.byteLength > 0)
      if (hasEncrypted && (row.value === undefined || row.value === null || row.value === "")) {
        result.protected++
        continue
      }
      const expires = chromiumSecondsFromSecondsSince1601(row.expires_utc)
      result.cookies.push({
        domain: host,
        name,
        value: typeof row.value === "string" ? row.value : "",
        path: typeof row.path === "string" && row.path.startsWith("/") ? row.path : "/",
        secure: Number(row.is_secure) === 1,
        httpOnly: Number(row.is_httponly) === 1,
        hostOnly: !host.startsWith("."),
        session: expires === undefined,
        ...(expires !== undefined ? { expirationDate: expires } : {}),
        sameSite: chromiumSameSite(row.samesite),
      })
    }
    return result
  } finally {
    await close()
  }
}

function bookmarkable(url: string) {
  if (!URL.canParse(url)) return false
  return /^(https?|file|workspace|artifact):/i.test(url)
}

function bookmarkTitle(name: unknown, url: string) {
  const trimmed = typeof name === "string" ? name.trim() : ""
  if (trimmed) return pageTitle(trimmed)
  try {
    const parsed = new URL(url)
    return pageTitle(parsed.host || parsed.pathname || url)
  } catch {
    return pageTitle(url)
  }
}

function readChromiumBookmarksFile(raw: unknown, now: number): CoderRupeeBookmarks {
  const result: CoderRupeeBookmarks = { bookmarks: [], folders: [] }
  if (!isRecord(raw) || !isRecord(raw.roots)) return result
  let counter = 0
  let folderCounter = 0
  const seenUrls = new Set<string>()

  const walk = (node: unknown, folderId: string | undefined, depth: number) => {
    if (!isRecord(node)) return
    const children = Array.isArray(node.children) ? node.children : []
    for (const child of children) {
      if (!isRecord(child)) continue
      if (child.type === "folder") {
        const name = typeof child.name === "string" ? pageTitle(child.name) : "Folder"
        if (depth >= 1) {
          walk(child, folderId, depth)
          continue
        }
        folderCounter++
        const id = `chromium-folder-${typeof child.guid === "string" ? child.guid : `${folderCounter}-${stableId("f", name)}`}`
        if (!result.folders.some((folder) => folder.id === id)) {
          result.folders.push({ id, name, createdAt: chromiumMs(child.date_added) || now })
        }
        walk(child, id, depth + 1)
        continue
      }
      if (child.type !== "url" || typeof child.url !== "string" || !bookmarkable(child.url)) continue
      if (seenUrls.has(child.url)) continue
      seenUrls.add(child.url)
      counter++
      const id = `chromium-${typeof child.guid === "string" ? child.guid : stableId("bm", `${child.url}-${counter}`)}`
      result.bookmarks.push({
        id,
        url: child.url,
        title: bookmarkTitle(child.name, child.url),
        ...(folderId ? { folderId } : {}),
        createdAt: chromiumMs(child.date_added) || now,
      })
    }
  }

  for (const [key, root] of Object.entries(raw.roots)) {
    if (!isRecord(root)) continue
    if (key === "bookmark_bar") {
      walk(root, undefined, 0)
      continue
    }
    folderCounter++
    const name = typeof root.name === "string" && root.name.trim() ? pageTitle(root.name) : key === "other" ? "Other bookmarks" : key
    const id = `chromium-folder-${typeof root.guid === "string" ? root.guid : `${folderCounter}-${stableId("f", name)}`}`
    if (!result.folders.some((folder) => folder.id === id)) {
      result.folders.push({ id, name, createdAt: chromiumMs(root.date_added) || now })
    }
    walk(root, id, 1)
  }
  return result
}

async function readChromiumBookmarks(file: string, now: number) {
  const exists = await fs.stat(file).then((info) => info.isFile()).catch(() => false)
  if (!exists) return { bookmarks: [], folders: [] } satisfies CoderRupeeBookmarks
  try {
    return readChromiumBookmarksFile(await readJsoncFile(file), now)
  } catch {
    return { bookmarks: [], folders: [] } satisfies CoderRupeeBookmarks
  }
}

async function detectPasskeys(profileDir: string) {
  let count = 0
  let stores = 0
  const entries = await fs.readdir(profileDir, { withFileTypes: true }).catch(() => [])
  for (const entry of entries) {
    if (!entry.isFile()) continue
    if (!/login data|web data/i.test(entry.name)) continue
    const file = path.join(profileDir, entry.name)
    const { db, close } = await openSqliteReadOnly(file).catch(() => ({ db: undefined, close: async () => undefined }))
    if (!db) continue
    try {
      const tables = db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
        .all() as { name: string }[]
      for (const table of tables) {
        if (!/webauthn|passkey/i.test(table.name)) continue
        stores++
        const row = db.prepare(`SELECT count(*) AS count FROM ${JSON.stringify(table.name)}`).get() as
          | { count?: number | bigint }
          | undefined
        count += Number(row?.count ?? 0)
      }
    } catch {
      // unreadable profile database: ignore, passkeys are reported as skipped anyway
    } finally {
      await close()
    }
  }
  return { count, stores }
}

async function profileDataDirs(root: string) {
  const candidates = [root, path.join(root, "Default"), path.join(root, "Partitions", "opencode-browser")]
  const entries = await fs.readdir(root, { withFileTypes: true }).catch(() => [])
  for (const entry of entries) {
    if (entry.isDirectory() && (entry.name === "Default" || entry.name.startsWith("Profile"))) {
      candidates.push(path.join(root, entry.name))
    }
  }
  const unique = [...new Set(candidates)]
  const found: string[] = []
  for (const dir of unique) {
    const hasData = await Promise.all(
      ["History", "Bookmarks", "Cookies", path.join("Network", "Cookies")].map((name) =>
        fs
          .stat(path.join(dir, name))
          .then((info) => info.isFile())
          .catch(() => false),
      ),
    )
    if (hasData.some(Boolean)) found.push(dir)
  }
  return found.length > 0 ? found : [root]
}

async function readChromiumProfile(dir: string) {
  const result = {
    history: [] as PageVisit[],
    cookies: [] as BrowserCookieExport[],
    protectedCookies: 0,
    failedCookies: 0,
    bookmarks: { bookmarks: [], folders: [] } as CoderRupeeBookmarks,
    passkeys: 0,
    passkeyStores: 0,
  }
  const now = Date.now()
  for (const dataDir of await profileDataDirs(dir)) {
    result.history.push(...(await readChromiumHistory(path.join(dataDir, "History"))))
    const cookieFiles = [path.join(dataDir, "Network", "Cookies"), path.join(dataDir, "Cookies")]
    for (const file of cookieFiles) {
      const read = await readChromiumCookies(file)
      result.cookies.push(...read.cookies)
      result.protectedCookies += read.protected
      result.failedCookies += read.failed
    }
    const bookmarks = await readChromiumBookmarks(path.join(dataDir, "Bookmarks"), now)
    const folderIds = new Set(result.bookmarks.folders.map((folder) => folder.id))
    for (const folder of bookmarks.folders) {
      if (folderIds.has(folder.id)) continue
      folderIds.add(folder.id)
      result.bookmarks.folders.push(folder)
    }
    const bookmarkUrls = new Set(result.bookmarks.bookmarks.map((bookmark) => bookmark.url))
    for (const bookmark of bookmarks.bookmarks) {
      if (bookmarkUrls.has(bookmark.url)) continue
      bookmarkUrls.add(bookmark.url)
      result.bookmarks.bookmarks.push(bookmark)
    }
    const passkeys = await detectPasskeys(dataDir)
    result.passkeys += passkeys.count
    result.passkeyStores += passkeys.stores
  }
  return result
}

async function mergeHistoryStore(directory: string, pages: PageVisit[]) {
  await fs.mkdir(directory, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(path.join(directory, "history.sqlite"))
  try {
    db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS pages (
        id INTEGER PRIMARY KEY,
        key TEXT NOT NULL UNIQUE,
        url TEXT NOT NULL,
        title TEXT NOT NULL,
        visits INTEGER NOT NULL,
        typed INTEGER NOT NULL,
        visited INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;
    `)
    const distinct = new Map<string, PageVisit>()
    let skipped = 0
    for (const page of pages) {
      const normalized = normalizePage(page)
      if (!normalized) {
        skipped++
        continue
      }
      const next = normalized.page
      const known = distinct.get(normalized.key)
      distinct.set(
        normalized.key,
        known
          ? {
              url: next.visited >= known.visited ? next.url : known.url,
              title: (next.visited >= known.visited ? next.title : known.title) || known.title || next.title,
              visits: Math.min(10_000_000, known.visits + next.visits),
              typed: Math.min(10_000_000, known.typed + next.typed),
              visited: Math.max(known.visited, next.visited),
            }
          : next,
      )
    }
    const merged = db.prepare(`
      INSERT INTO pages (key, url, title, visits, typed, visited) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT (key) DO UPDATE SET
        url = CASE WHEN excluded.visited >= visited THEN excluded.url ELSE url END,
        title = CASE WHEN excluded.title != '' AND (excluded.visited >= visited OR title = '') THEN excluded.title ELSE title END,
        visits = max(visits, excluded.visits),
        typed = max(typed, excluded.typed),
        visited = max(visited, excluded.visited)
    `)
    db.exec("BEGIN")
    try {
      for (const [key, page] of distinct) {
        merged.run(key, page.url, page.title, page.visits, page.typed, page.visited)
      }
      const row = db.prepare("SELECT count(*) AS count FROM pages").get() as { count?: number | bigint } | undefined
      const count = Number(row?.count ?? 0)
      if (count > MAX_PAGES) {
        db.prepare(
          "DELETE FROM pages WHERE id IN (SELECT id FROM pages ORDER BY visits ASC, visited ASC LIMIT ?)",
        ).run(count - MAX_PAGES)
      }
      db.exec("COMMIT")
    } catch (error) {
      db.exec("ROLLBACK")
      throw error
    }
    return { merged: distinct.size, skipped }
  } finally {
    db.close()
  }
}

async function readExistingJson(file: string): Promise<unknown> {
  const exists = await fs.stat(file).then((info) => info.isFile()).catch(() => false)
  if (!exists) return undefined
  try {
    return await readJsoncFile(file)
  } catch {
    return undefined
  }
}

async function mergeCookiesBundle(file: string, incoming: BrowserCookieExport[], force: boolean) {
  const existingRaw = await readExistingJson(file)
  const existing: BrowserCookieExport[] = Array.isArray(existingRaw)
    ? (existingRaw.filter(isRecord) as unknown as BrowserCookieExport[])
    : isRecord(existingRaw) && Array.isArray(existingRaw.cookies)
      ? (existingRaw.cookies.filter(isRecord) as unknown as BrowserCookieExport[])
      : []
  const key = (cookie: BrowserCookieExport) => `${cookie.domain}\n${cookie.name}\n${cookie.path}`
  const map = new Map(existing.map((cookie) => [key(cookie), cookie]))
  let added = 0
  for (const cookie of incoming) {
    const id = key(cookie)
    if (map.has(id)) {
      if (!force) continue
      map.set(id, cookie)
      added++
      continue
    }
    map.set(id, cookie)
    added++
  }
  await writeJsonAtomic(file, [...map.values()])
  return added
}

async function mergeBookmarksBundle(file: string, incoming: CoderRupeeBookmarks, force: boolean) {
  const existingRaw = await readExistingJson(file)
  const existing: CoderRupeeBookmarks =
    isRecord(existingRaw) && Array.isArray(existingRaw.bookmarks) && Array.isArray(existingRaw.folders)
      ? (existingRaw as unknown as CoderRupeeBookmarks)
      : { bookmarks: [], folders: [] }
  const folders = [...existing.folders]
  const folderIds = new Set(folders.map((folder) => folder.id))
  let added = 0
  for (const folder of incoming.folders) {
    if (folderIds.has(folder.id)) continue
    folderIds.add(folder.id)
    folders.push(folder)
    added++
  }
  const bookmarks = [...existing.bookmarks]
  const byUrl = new Map(bookmarks.map((bookmark, index) => [bookmark.url, index]))
  for (const bookmark of incoming.bookmarks) {
    const index = byUrl.get(bookmark.url)
    if (index !== undefined) {
      if (force) {
        bookmarks[index] = bookmark
        added++
      }
      continue
    }
    byUrl.set(bookmark.url, bookmarks.length)
    bookmarks.push(bookmark)
    added++
  }
  await writeJsonAtomic(file, { bookmarks, folders })
  return added
}

export type BrowserMigrationInput = {
  historyDirs: string[]
  profileDirs: string[]
  targetUserDataDir?: string
  dryRun: boolean
  force: boolean
}

/**
 * Imports OpenCode's browser history and its Chromium profile data into
 * CoderRupee's browser storage/import formats. Cookie values are written only
 * to a 0600 import bundle and are never reported or logged.
 */
export async function migrateBrowser(input: BrowserMigrationInput): Promise<SectionReport> {
  const report = emptySection("browser", "skipped")
  const notes = report.notes
  const pages: PageVisit[] = []
  const cookies: BrowserCookieExport[] = []
  let protectedCookies = 0
  let failedCookies = 0
  const bookmarks: CoderRupeeBookmarks = { bookmarks: [], folders: [] }
  let passkeys = 0
  let passkeyStores = 0

  for (const dir of input.historyDirs) {
    try {
      const read = await readOpenCodeBrowserHistory(dir)
      if (read.length > 0) {
        pages.push(...read)
        report.items.push({ name: path.basename(dir), status: "imported", count: read.length, detail: "browser history" })
      }
    } catch (error) {
      report.failed++
      report.items.push({
        name: path.basename(dir),
        status: "failed",
        detail: (error instanceof Error ? error.message : String(error)).slice(0, 160),
      })
    }
  }

  for (const dir of input.profileDirs) {
    try {
      const profile = await readChromiumProfile(dir)
      pages.push(...profile.history)
      cookies.push(...profile.cookies)
      protectedCookies += profile.protectedCookies
      failedCookies += profile.failedCookies
      passkeys += profile.passkeys
      passkeyStores += profile.passkeyStores
      const folderIds = new Set(bookmarks.folders.map((folder) => folder.id))
      for (const folder of profile.bookmarks.folders) {
        if (folderIds.has(folder.id)) continue
        folderIds.add(folder.id)
        bookmarks.folders.push(folder)
      }
      const urls = new Set(bookmarks.bookmarks.map((bookmark) => bookmark.url))
      for (const bookmark of profile.bookmarks.bookmarks) {
        if (urls.has(bookmark.url)) continue
        urls.add(bookmark.url)
        bookmarks.bookmarks.push(bookmark)
      }
      report.items.push({
        name: path.basename(dir),
        status: profile.history.length + profile.cookies.length + profile.bookmarks.bookmarks.length > 0 ? "imported" : "skipped",
        count: profile.history.length + profile.cookies.length + profile.bookmarks.bookmarks.length,
        detail: `history=${profile.history.length} cookies=${profile.cookies.length} bookmarks=${profile.bookmarks.bookmarks.length}`,
      })
    } catch (error) {
      report.failed++
      report.items.push({
        name: path.basename(dir),
        status: "failed",
        detail: (error instanceof Error ? error.message : String(error)).slice(0, 160),
      })
    }
  }

  if (pages.length === 0 && cookies.length === 0 && bookmarks.bookmarks.length === 0 && protectedCookies === 0) {
    notes.push("no OpenCode browser data found")
    return finalizeSection(report, input.dryRun)
  }

  if (!input.targetUserDataDir) {
    notes.push("CoderRupee desktop user data directory was not found; browser data was not written")
    report.skipped += pages.length + cookies.length + bookmarks.bookmarks.length
    return finalizeSection(report, input.dryRun)
  }

  const importDir = targetBrowserImportDir(input.targetUserDataDir)

  if (pages.length > 0) {
    if (input.dryRun) {
      const valid = new Set(pages.map((page) => pageKey(page.url)).filter(Boolean)).size
      report.imported += valid
      report.items.push({ name: "history", status: "dry-run", count: valid, detail: "would merge into browser-history/history.sqlite" })
    } else {
      try {
        const merged = await mergeHistoryStore(path.join(input.targetUserDataDir, "browser-history"), pages)
        report.imported += merged.merged
        report.skipped += merged.skipped
        report.items.push({
          name: "history",
          status: merged.merged > 0 ? "imported" : "skipped",
          count: merged.merged,
          detail: "merged into browser-history/history.sqlite",
        })
      } catch (error) {
        report.failed++
        report.items.push({
          name: "history",
          status: "failed",
          detail: (error instanceof Error ? error.message : String(error)).slice(0, 160),
        })
      }
    }
  }

  if (cookies.length > 0 || protectedCookies > 0) {
    if (input.dryRun) {
      report.imported += cookies.length
      report.items.push({
        name: "cookies",
        status: "dry-run",
        count: cookies.length,
        detail: `would write import bundle; protected=${protectedCookies} failed=${failedCookies}`,
      })
    } else {
      try {
        const added = await mergeCookiesBundle(path.join(importDir, "opencode-cookies.json"), cookies, input.force)
        report.imported += added
        report.items.push({
          name: "cookies",
          status: added > 0 ? "imported" : "skipped",
          count: added,
          detail: `browser-import/opencode-cookies.json; protected=${protectedCookies} failed=${failedCookies}`,
        })
      } catch (error) {
        report.failed++
        report.items.push({
          name: "cookies",
          status: "failed",
          detail: (error instanceof Error ? error.message : String(error)).slice(0, 160),
        })
      }
    }
    if (protectedCookies > 0) {
      report.skipped += protectedCookies
      notes.push(`${protectedCookies} encrypted cookie(s) from OpenCode's profile could not be decrypted and were skipped`)
    }
    if (failedCookies > 0) notes.push(`${failedCookies} unreadable cookie row(s) were skipped`)
  }

  if (bookmarks.bookmarks.length > 0 || bookmarks.folders.length > 0) {
    if (input.dryRun) {
      report.imported += bookmarks.bookmarks.length
      report.items.push({
        name: "bookmarks",
        status: "dry-run",
        count: bookmarks.bookmarks.length,
        detail: `would write import bundle with ${bookmarks.folders.length} folder(s)`,
      })
    } else {
      try {
        const added = await mergeBookmarksBundle(path.join(importDir, "opencode-bookmarks.json"), bookmarks, input.force)
        report.imported += added
        report.items.push({
          name: "bookmarks",
          status: added > 0 ? "imported" : "skipped",
          count: added,
          detail: "browser-import/opencode-bookmarks.json",
        })
      } catch (error) {
        report.failed++
        report.items.push({
          name: "bookmarks",
          status: "failed",
          detail: (error instanceof Error ? error.message : String(error)).slice(0, 160),
        })
      }
    }
  }

  if (passkeys > 0 || passkeyStores > 0) {
    report.skipped += passkeys
    notes.push(
      `${passkeys} passkey credential(s) across ${passkeyStores} store(s) were found but not copied: CoderRupee's browser does not store passkeys and OpenCode's are OS-bound/encrypted`,
    )
    report.items.push({
      name: "passkeys",
      status: "skipped",
      count: passkeys,
      detail: "not portable; left in the source profile",
    })
  }

  report.status = report.failed > 0 ? "failed" : report.imported > 0 ? "imported" : "skipped"
  return finalizeSection(report, input.dryRun)
}
