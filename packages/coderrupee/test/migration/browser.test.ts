import { describe, expect, test } from "bun:test"
import fs from "node:fs/promises"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"
import { migrateBrowser, readOpenCodeBrowserHistory } from "../../src/migration/browser"
import { discoverOpenCodeLayout } from "../../src/migration/paths"
import { tempDir } from "./helpers"

const COOKIE_VALUE = "session-cookie-super-secret-value"

async function createHistoryDb(file: string, pages: Array<{ url: string; title: string; visits: number; typed: number; visited: number }>) {
  await fs.mkdir(path.dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec(`
    CREATE TABLE pages (id INTEGER PRIMARY KEY, key TEXT NOT NULL UNIQUE, url TEXT NOT NULL, title TEXT NOT NULL, visits INTEGER NOT NULL, typed INTEGER NOT NULL, visited INTEGER NOT NULL);
    CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;
  `)
  const insert = db.prepare("INSERT INTO pages (key, url, title, visits, typed, visited) VALUES (?,?,?,?,?,?)")
  pages.forEach((page, index) => insert.run(`k${index}`, page.url, page.title, page.visits, page.typed, page.visited))
  db.close()
}

async function createChromiumProfile(dir: string) {
  await fs.mkdir(path.join(dir, "Network"), { recursive: true })
  const history = new DatabaseSync(path.join(dir, "History"))
  history.exec("CREATE TABLE urls (id INTEGER PRIMARY KEY, url TEXT, title TEXT, visit_count INTEGER, typed_count INTEGER, last_visit_time INTEGER, hidden INTEGER DEFAULT 0)")
  const windowsTime = (ms: number) => (ms + 11_644_473_600_000) * 1000
  history
    .prepare("INSERT INTO urls (url, title, visit_count, typed_count, last_visit_time, hidden) VALUES (?,?,?,?,?,0)")
    .run("https://example.com/docs", "Example Docs", 3, 1, windowsTime(1_700_000_000_000))
  history
    .prepare("INSERT INTO urls (url, title, visit_count, typed_count, last_visit_time, hidden) VALUES (?,?,?,?,?,1)")
    .run("https://hidden.example.com/", "Hidden", 1, 0, windowsTime(1_700_000_000_000))
  history.close()

  const cookies = new DatabaseSync(path.join(dir, "Network", "Cookies"))
  cookies.exec(
    "CREATE TABLE cookies (host_key TEXT, name TEXT, value TEXT, path TEXT, expires_utc INTEGER, is_secure INTEGER, is_httponly INTEGER, samesite INTEGER, encrypted_value BLOB)",
  )
  const insertCookie = cookies.prepare("INSERT INTO cookies VALUES (?,?,?,?,?,?,?,?,?)")
  insertCookie.run(".example.com", "sid", COOKIE_VALUE, "/", 0, 1, 1, 1, new Uint8Array())
  insertCookie.run(".example.com", "enc", "", "/", 0, 1, 0, 1, new Uint8Array([1, 2, 3]))
  cookies.close()

  await fs.writeFile(
    path.join(dir, "Bookmarks"),
    JSON.stringify({
      roots: {
        bookmark_bar: {
          type: "folder",
          name: "Bookmarks bar",
          children: [
            { type: "url", name: "Bar Link", url: "https://bar.example.com/", guid: "bar-1", date_added: "13300000000000000" },
            {
              type: "folder",
              name: "Work",
              guid: "folder-work",
              date_added: "13300000000000000",
              children: [{ type: "url", name: "Work Link", url: "https://work.example.com/", guid: "work-1" }],
            },
          ],
        },
        other: {
          type: "folder",
          name: "Other bookmarks",
          children: [{ type: "url", name: "Other Link", url: "https://other.example.com/", guid: "other-1" }],
        },
      },
    }),
  )

  const login = new DatabaseSync(path.join(dir, "Login Data"))
  login.exec("CREATE TABLE webauthn_credentials (id INTEGER PRIMARY KEY, credential_id BLOB)")
  login.prepare("INSERT INTO webauthn_credentials (credential_id) VALUES (?)").run(new Uint8Array([9]))
  login.close()
}

describe("OpenCode browser migration", () => {
  test("discovers browser history and Chromium profile directories under a source root", async () => {
    const root = await tempDir()
    const source = path.join(root, "opencode")
    await createHistoryDb(path.join(source, "browser-history", "history.sqlite"), [
      { url: "https://opencode.example.com/", title: "OpenCode", visits: 2, typed: 0, visited: 1000 },
    ])
    await createChromiumProfile(path.join(source, "browser-profile-1"))
    const layout = await discoverOpenCodeLayout({ source })
    expect(layout.browserHistoryDirs).toContain(path.join(source, "browser-history"))
    expect(layout.browserProfileDirs).toContain(path.join(source, "browser-profile-1"))
    const pages = await readOpenCodeBrowserHistory(path.join(source, "browser-history"))
    expect(pages).toHaveLength(1)
    expect(pages[0]?.url).toBe("https://opencode.example.com/")
  })

  test("merges history and writes cookie/bookmark import bundles without leaking secrets", async () => {
    const root = await tempDir()
    const historyDir = path.join(root, "opencode", "browser-history")
    const profileDir = path.join(root, "opencode", "browser-profile-1")
    const targetUserData = path.join(root, "coderrupee-desktop")
    await createHistoryDb(path.join(historyDir, "history.sqlite"), [
      { url: "https://opencode.example.com/", title: "OpenCode", visits: 2, typed: 0, visited: 1000 },
      { url: "not a url", title: "bad", visits: 1, typed: 0, visited: 1000 },
    ])
    await createChromiumProfile(profileDir)

    const dry = await migrateBrowser({
      historyDirs: [historyDir],
      profileDirs: [profileDir],
      targetUserDataDir: targetUserData,
      dryRun: true,
      force: false,
    })
    expect(dry.status).toBe("dry-run")
    await expect(fs.stat(path.join(targetUserData, "browser-history", "history.sqlite"))).rejects.toThrow()
    await expect(fs.stat(path.join(targetUserData, "browser-import", "opencode-cookies.json"))).rejects.toThrow()

    const report = await migrateBrowser({
      historyDirs: [historyDir],
      profileDirs: [profileDir],
      targetUserDataDir: targetUserData,
      dryRun: false,
      force: false,
    })
    expect(report.failed).toBe(0)
    expect(report.status).toBe("imported")
    expect(JSON.stringify(report)).not.toContain(COOKIE_VALUE)
    expect(report.notes.join("\n")).toContain("1 encrypted cookie")
    expect(report.notes.join("\n")).toContain("1 passkey credential")
    expect(report.items.find((item) => item.name === "passkeys")?.status).toBe("skipped")

    const target = new DatabaseSync(path.join(targetUserData, "browser-history", "history.sqlite"))
    const pages = target.prepare("SELECT url, title, visits, typed, visited FROM pages ORDER BY url").all() as Array<Record<string, unknown>>
    target.close()
    expect(pages.map((page) => page.url)).toEqual([
      "https://example.com/docs",
      "https://opencode.example.com/",
    ])
    expect(pages.find((page) => page.url === "https://example.com/docs")?.title).toBe("Example Docs")

    const cookieBundle = JSON.parse(await fs.readFile(path.join(targetUserData, "browser-import", "opencode-cookies.json"), "utf8"))
    expect(Array.isArray(cookieBundle)).toBe(true)
    expect(cookieBundle).toHaveLength(1)
    expect(cookieBundle[0]).toMatchObject({
      domain: ".example.com",
      name: "sid",
      value: COOKIE_VALUE,
      path: "/",
      secure: true,
      httpOnly: true,
      hostOnly: false,
      session: true,
      sameSite: "lax",
    })

    const bookmarkBundle = JSON.parse(
      await fs.readFile(path.join(targetUserData, "browser-import", "opencode-bookmarks.json"), "utf8"),
    )
    expect(bookmarkBundle.bookmarks).toHaveLength(3)
    expect(bookmarkBundle.bookmarks.find((item: { url: string }) => item.url === "https://bar.example.com/").folderId).toBeUndefined()
    expect(bookmarkBundle.bookmarks.find((item: { url: string }) => item.url === "https://work.example.com/").folderId).toBe(
      "chromium-folder-folder-work",
    )
    expect(bookmarkBundle.bookmarks.find((item: { url: string }) => item.url === "https://other.example.com/").folderId).toBeTruthy()
    expect(bookmarkBundle.folders.map((folder: { name: string }) => folder.name).sort()).toEqual([
      "Other bookmarks",
      "Work",
    ])

    const again = await migrateBrowser({
      historyDirs: [historyDir],
      profileDirs: [profileDir],
      targetUserDataDir: targetUserData,
      dryRun: false,
      force: false,
    })
    expect(again.failed).toBe(0)
    expect(again.items.find((item) => item.name === "cookies")?.status).toBe("skipped")
    expect(again.items.find((item) => item.name === "bookmarks")?.status).toBe("skipped")
    const targetAgain = new DatabaseSync(path.join(targetUserData, "browser-history", "history.sqlite"))
    expect((targetAgain.prepare("SELECT count(*) AS count FROM pages").get() as { count: number }).count).toBe(2)
    targetAgain.close()
  })

  test("skips cleanly without browser data", async () => {
    const root = await tempDir()
    const report = await migrateBrowser({
      historyDirs: [path.join(root, "missing")],
      profileDirs: [],
      targetUserDataDir: path.join(root, "target"),
      dryRun: false,
      force: false,
    })
    expect(report.status).toBe("skipped")
    expect(report.failed).toBe(0)
  })
})
