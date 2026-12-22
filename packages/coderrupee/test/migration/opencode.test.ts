import { describe, expect, test } from "bun:test"
import fs from "node:fs/promises"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"
import {
  formatMigrationReport,
  formatStatus,
  openCodeStatus,
  runOpenCodeMigration,
  selectedSections,
} from "../../src/migration/opencode"
import { discoverTargetUserData } from "../../src/migration/paths"
import { initDatabase, tempDir } from "./helpers"

const API_SECRET = "sk-config-secret-xyz"
const AUTH_SECRET = "auth-secret-xyz"
const COOKIE_SECRET = "cookie-secret-xyz"
const PROMPT_SECRET = "private prompt text xyz"

async function writeJson(file: string, value: unknown) {
  await fs.mkdir(path.dirname(file), { recursive: true })
  await fs.writeFile(file, JSON.stringify(value, null, 2))
}

async function buildSource(root: string) {
  const configDir = path.join(root, "config", "opencode")
  const dataDir = path.join(root, "share", "opencode")
  const stateDir = path.join(root, "state", "opencode")
  const worktree = path.join(root, "work")

  await writeJson(path.join(configDir, "opencode.json"), {
    model: "custom/model",
    provider: {
      custom: { name: "Custom", options: { baseURL: "http://localhost:11434/v1", apiKey: API_SECRET } },
      opencode: { name: "Upstream" },
    },
    theme: "tokyonight",
  })
  await writeJson(path.join(configDir, "service.json"), { port: 4200, hostname: "127.0.0.1" })
  await writeJson(path.join(dataDir, "auth.json"), {
    anthropic: { type: "api", key: AUTH_SECRET },
    opencode: { type: "api", key: "upstream-account-secret" },
  })
  await writeJson(path.join(stateDir, "kv.json"), { theme: "tokyonight", unknown: true })
  await writeJson(path.join(stateDir, "model.json"), {
    recent: ["custom/model"],
    favorite: [{ providerID: "anthropic", modelID: "claude-sonnet-4" }],
    variant: { "custom/model": "high" },
  })
  await fs.writeFile(
    path.join(stateDir, "prompt-history.jsonl"),
    JSON.stringify({ input: PROMPT_SECRET, parts: [{ type: "text", text: PROMPT_SECRET }] }) + "\n",
  )

  await fs.mkdir(path.join(dataDir, "tool-output"), { recursive: true })
  await fs.writeFile(path.join(dataDir, "tool-output", "tool_1.txt"), "tool output")

  const historyDir = path.join(dataDir, "browser-history")
  await fs.mkdir(historyDir, { recursive: true })
  const history = new DatabaseSync(path.join(historyDir, "history.sqlite"))
  history.exec(
    "CREATE TABLE pages (id INTEGER PRIMARY KEY, key TEXT NOT NULL UNIQUE, url TEXT NOT NULL, title TEXT NOT NULL, visits INTEGER NOT NULL, typed INTEGER NOT NULL, visited INTEGER NOT NULL); CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;",
  )
  history.prepare("INSERT INTO pages (key, url, title, visits, typed, visited) VALUES (?,?,?,?,?,?)").run(
    "k",
    "https://example.com/",
    "Example",
    1,
    0,
    1000,
  )
  history.close()

  const profileDir = path.join(dataDir, "browser-profile-1")
  await fs.mkdir(path.join(profileDir, "Network"), { recursive: true })
  const cookies = new DatabaseSync(path.join(profileDir, "Network", "Cookies"))
  cookies.exec(
    "CREATE TABLE cookies (host_key TEXT, name TEXT, value TEXT, path TEXT, expires_utc INTEGER, is_secure INTEGER, is_httponly INTEGER, samesite INTEGER, encrypted_value BLOB)",
  )
  cookies.prepare("INSERT INTO cookies VALUES (?,?,?,?,?,?,?,?,?)").run(
    ".example.com",
    "sid",
    COOKIE_SECRET,
    "/",
    0,
    1,
    1,
    1,
    new Uint8Array(),
  )
  cookies.close()

  const source = new DatabaseSync(path.join(dataDir, "opencode.db"))
  source.exec(`
    CREATE TABLE project (id TEXT PRIMARY KEY, worktree TEXT, vcs TEXT, name TEXT, time_created INTEGER, time_updated INTEGER, sandboxes TEXT);
    CREATE TABLE session (id TEXT PRIMARY KEY, project_id TEXT, slug TEXT, directory TEXT, title TEXT, version TEXT, time_created INTEGER, time_updated INTEGER);
    CREATE TABLE message (id TEXT PRIMARY KEY, session_id TEXT, time_created INTEGER, time_updated INTEGER, data TEXT);
    CREATE TABLE part (id TEXT PRIMARY KEY, message_id TEXT, session_id TEXT, time_created INTEGER, time_updated INTEGER, data TEXT);
  `)
  source.prepare("INSERT INTO project VALUES (?,?,?,?,?,?,?)").run("proj1", worktree, "git", "Work", 1, 2, "[]")
  source
    .prepare("INSERT INTO session VALUES (?,?,?,?,?,?,?,?)")
    .run("ses_1", "proj1", "one", worktree, "Session One", "1.0.0", 1000, 2000)
  source
    .prepare("INSERT INTO message VALUES (?,?,?,?,?)")
    .run("msg_1", "ses_1", 1000, 1001, JSON.stringify({ role: "user", time: { created: 1000 } }))
  source
    .prepare("INSERT INTO part VALUES (?,?,?,?,?,?)")
    .run("prt_1", "msg_1", "ses_1", 1000, 1001, JSON.stringify({ type: "text", text: "hello" }))
  source.close()
}

describe("OpenCode migration orchestrator and status", () => {
  test("selects sections from CLI flags", () => {
    expect(selectedSections({})).toEqual(["config", "preferences", "sessions", "workspace"])
    expect(selectedSections({ all: true })).toEqual(["config", "preferences", "browser", "sessions", "workspace"])
    expect(selectedSections({ all: true, auth: true })).toEqual([
      "config",
      "preferences",
      "browser",
      "sessions",
      "workspace",
      "auth",
    ])
    expect(selectedSections({ config: true, browser: true })).toEqual(["config", "browser"])
    expect(selectedSections({ sessions: true, all: true })).toEqual([
      "config",
      "preferences",
      "browser",
      "sessions",
      "workspace",
    ])
  })

  test("reports status without leaking secrets", async () => {
    const root = await tempDir()
    await buildSource(root)
    const status = await openCodeStatus({ source: root })
    expect(status.config.present).toBe(true)
    expect(status.sessions.exists).toBe(true)
    expect(status.sessions.sessions).toBe(1)
    expect(status.sessions.messages).toBe(1)
    expect(status.sessions.parts).toBe(1)
    expect(status.auth.entries).toBe(2)
    expect(status.auth.providers).toEqual(["anthropic", "opencode"])
    expect(status.preferences.kvKeys).toBe(2)
    expect(status.preferences.modelRecent).toBe(1)
    expect(status.preferences.modelFavorites).toBe(1)
    expect(status.preferences.promptHistory).toBe(1)
    expect(status.browser.historyPages).toBe(1)
    expect(status.browser.cookies).toBe(1)
    expect(status.workspace.toolOutput).toBe(true)
    const text = formatStatus(status) + JSON.stringify(status)
    expect(text).not.toContain(API_SECRET)
    expect(text).not.toContain(AUTH_SECRET)
    expect(text).not.toContain(COOKIE_SECRET)
    expect(text).not.toContain(PROMPT_SECRET)
    expect(text).not.toContain("upstream-account-secret")
  })

  test("runs dry-run and full migration with isolated targets", async () => {
    const root = await tempDir()
    await buildSource(root)
    const targetsRoot = path.join(root, "target")
    const targets = {
      configDir: path.join(targetsRoot, "config"),
      dataDir: path.join(targetsRoot, "data"),
      stateDir: path.join(targetsRoot, "state"),
      cacheDir: path.join(targetsRoot, "cache"),
      dbPath: path.join(targetsRoot, "coderrupee.db"),
      userDataDir: path.join(targetsRoot, "desktop"),
    }
    await initDatabase(targets.dbPath)

    const dry = await runOpenCodeMigration({
      source: root,
      targets,
      dryRun: true,
      yes: false,
      force: false,
      sections: ["config", "preferences", "browser", "sessions", "workspace"],
    })
    expect(dry.dryRun).toBe(true)
    expect(dry.sections.map((section) => section.section)).toEqual([
      "config",
      "preferences",
      "browser",
      "sessions",
      "workspace",
    ])
    await expect(fs.stat(path.join(targets.configDir, "coderrupee.json"))).rejects.toThrow()
    await expect(fs.stat(path.join(targets.stateDir, "kv.json"))).rejects.toThrow()
    await expect(fs.stat(path.join(targets.userDataDir, "browser-history", "history.sqlite"))).rejects.toThrow()
    const dryDb = new DatabaseSync(targets.dbPath)
    expect((dryDb.prepare("SELECT count(*) AS count FROM session").get() as { count: number }).count).toBe(0)
    dryDb.close()

    const report = await runOpenCodeMigration({
      source: root,
      targets,
      dryRun: false,
      yes: false,
      force: false,
      sections: ["config", "preferences", "browser", "sessions", "workspace"],
    })
    expect(report.totals.failed).toBe(0)
    expect(report.sections.every((section) => section.status !== "failed")).toBe(true)
    expect(await fs.readFile(path.join(targets.configDir, "coderrupee.json"), "utf8")).toContain("http://localhost:11434/v1")
    expect(await fs.readFile(path.join(targets.stateDir, "prompt-history.jsonl"), "utf8")).toContain(PROMPT_SECRET)
    expect(await fs.readFile(path.join(targets.dataDir, "tool-output", "tool_1.txt"), "utf8")).toBe("tool output")
    expect(await fs.readFile(path.join(targets.userDataDir, "browser-import", "opencode-cookies.json"), "utf8")).toContain(
      COOKIE_SECRET,
    )
    const db = new DatabaseSync(targets.dbPath)
    expect((db.prepare("SELECT count(*) AS count FROM session").get() as { count: number }).count).toBe(1)
    expect((db.prepare("SELECT count(*) AS count FROM message").get() as { count: number }).count).toBe(1)
    expect((db.prepare("SELECT count(*) AS count FROM part").get() as { count: number }).count).toBe(1)
    db.close()

    const summary = formatMigrationReport(report)
    expect(summary).toContain("OpenCode migration (applied)")
    expect(summary).toContain("sessions: imported")
    expect(summary).not.toContain(API_SECRET)
    expect(summary).not.toContain(AUTH_SECRET)
    expect(summary).not.toContain(COOKIE_SECRET)
    expect(summary).not.toContain(PROMPT_SECRET)
    expect(JSON.stringify(report)).not.toContain(PROMPT_SECRET)
  })

  test("auth migration is opt-in and respects confirmation", async () => {
    const root = await tempDir()
    await buildSource(root)
    const targetsRoot = path.join(root, "target")
    const targets = {
      configDir: path.join(targetsRoot, "config"),
      dataDir: path.join(targetsRoot, "data"),
      stateDir: path.join(targetsRoot, "state"),
      cacheDir: path.join(targetsRoot, "cache"),
      dbPath: path.join(targetsRoot, "coderrupee.db"),
      userDataDir: path.join(targetsRoot, "desktop"),
    }
    await initDatabase(targets.dbPath)
    const written: Array<[string, unknown]> = []
    const sink = async (providerID: string, info: Record<string, unknown>) => {
      written.push([providerID, info])
    }

    const unconfirmed = await runOpenCodeMigration({
      source: root,
      targets,
      dryRun: false,
      yes: false,
      force: false,
      sections: ["auth"],
      existingAuth: {},
      writeCredential: sink,
    })
    expect(unconfirmed.sections[0]?.status).toBe("skipped")
    expect(written).toHaveLength(0)

    const confirmed = await runOpenCodeMigration({
      source: root,
      targets,
      dryRun: false,
      yes: false,
      force: false,
      sections: ["auth"],
      existingAuth: {},
      writeCredential: sink,
      confirmAuth: async () => true,
    })
    expect(confirmed.sections[0]?.status).toBe("imported")
    expect(confirmed.sections[0]?.imported).toBe(1)
    expect(written.map(([id]) => id)).toEqual(["anthropic"])
    expect(JSON.stringify(confirmed)).not.toContain(AUTH_SECRET)
  })

  test("discovers CoderRupee desktop user data directory candidates", async () => {
    const root = await tempDir()
    const appData = path.join(root, "appdata")
    const expected = path.join(appData, "ai.coderrupee.desktop.dev")
    await fs.mkdir(expected, { recursive: true })
    const found = await discoverTargetUserData({
      platform: "win32",
      home: root,
      env: { APPDATA: appData, LOCALAPPDATA: path.join(root, "local") },
    })
    expect(found).toBe(expected)
  })
})
