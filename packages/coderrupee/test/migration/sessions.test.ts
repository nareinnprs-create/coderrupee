import { describe, expect, test } from "bun:test"
import fs from "node:fs/promises"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"
import { migrateSessions, type SessionImportStats } from "../../src/migration/sessions"
import { initDatabase, tempDir } from "./helpers"

function statsOf(report: { stats?: Record<string, unknown> }) {
  return report.stats as unknown as SessionImportStats
}

function createSourceDb(file: string, worktree: string) {
  const db = new DatabaseSync(file)
  db.exec(`
    CREATE TABLE project (
      id TEXT PRIMARY KEY, worktree TEXT, vcs TEXT, name TEXT, icon_url TEXT, icon_color TEXT,
      time_created INTEGER, time_updated INTEGER, time_initialized INTEGER, sandboxes TEXT
    );
    CREATE TABLE session (
      id TEXT PRIMARY KEY, project_id TEXT, parent_id TEXT, slug TEXT, directory TEXT, path TEXT,
      title TEXT, version TEXT, share_url TEXT, summary_additions INTEGER, summary_deletions INTEGER,
      summary_files INTEGER, summary_diffs TEXT, metadata TEXT, cost REAL, tokens_input INTEGER,
      tokens_output INTEGER, tokens_reasoning INTEGER, tokens_cache_read INTEGER, tokens_cache_write INTEGER,
      revert TEXT, permission TEXT, agent TEXT, model TEXT, time_created INTEGER, time_updated INTEGER,
      time_compacting INTEGER, time_viewed INTEGER, time_archived INTEGER
    );
    CREATE TABLE message (
      id TEXT PRIMARY KEY, session_id TEXT, time_created INTEGER, time_updated INTEGER, data TEXT
    );
    CREATE TABLE part (
      id TEXT PRIMARY KEY, message_id TEXT, session_id TEXT, time_created INTEGER, time_updated INTEGER, data TEXT
    );
    CREATE TABLE session_message (
      id TEXT PRIMARY KEY, session_id TEXT, type TEXT, seq INTEGER, time_created INTEGER, time_updated INTEGER, data TEXT
    );
  `)
  db.prepare("INSERT INTO project VALUES (?,?,?,?,?,?,?,?,?,?)").run(
    "proj1",
    worktree,
    "git",
    "Project One",
    null,
    null,
    1000,
    2000,
    null,
    JSON.stringify([worktree]),
  )
  const insertSession = db.prepare(
    "INSERT INTO session (id, project_id, parent_id, slug, directory, path, title, version, share_url, summary_additions, summary_deletions, summary_files, summary_diffs, metadata, cost, tokens_input, tokens_output, tokens_reasoning, tokens_cache_read, tokens_cache_write, revert, permission, agent, model, time_created, time_updated, time_compacting, time_viewed, time_archived) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
  )
  insertSession.run(
    "ses_parent",
    "proj1",
    null,
    "parent-session",
    worktree,
    "",
    "Parent Session",
    "1.2.3",
    "https://opencode.ai/share/upstream",
    10,
    2,
    3,
    JSON.stringify([{ file: "a.ts", additions: 10, deletions: 2 }]),
    JSON.stringify({ tag: "keep" }),
    0.25,
    100,
    50,
    10,
    5,
    2,
    JSON.stringify({ messageID: "msg_2", snapshot: "abc", diff: "patch" }),
    JSON.stringify({ edit: "ask" }),
    "build",
    JSON.stringify({ id: "claude-sonnet-4", providerID: "anthropic", variant: "high" }),
    1000,
    2000,
    1500,
    1600,
    null,
  )
  insertSession.run(
    "ses_child",
    "proj1",
    "ses_parent",
    "child-session",
    worktree,
    "sub",
    "Child Session",
    "1.2.3",
    null,
    null,
    null,
    null,
    null,
    null,
    0,
    0,
    0,
    0,
    0,
    0,
    null,
    null,
    null,
    null,
    1100,
    2100,
    null,
    null,
    2200,
  )
  db.prepare("INSERT INTO message VALUES (?,?,?,?,?)").run(
    "msg_1",
    "ses_parent",
    1000,
    1001,
    JSON.stringify({ role: "user", time: { created: 1000 }, agent: "build" }),
  )
  db.prepare("INSERT INTO message VALUES (?,?,?,?,?)").run(
    "msg_2",
    "ses_parent",
    1002,
    1003,
    JSON.stringify({ id: "msg_2", sessionID: "ses_parent", role: "assistant", time: { created: 1002, completed: 1003 } }),
  )
  db.prepare("INSERT INTO message VALUES (?,?,?,?,?)").run(
    "msg_3",
    "ses_child",
    1100,
    1101,
    JSON.stringify({ role: "user", time: { created: 1100 } }),
  )
  db.prepare("INSERT INTO part VALUES (?,?,?,?,?,?)").run(
    "prt_1",
    "msg_1",
    "ses_parent",
    1000,
    1000,
    JSON.stringify({ type: "text", text: "hello" }),
  )
  db.prepare("INSERT INTO part VALUES (?,?,?,?,?,?)").run(
    "prt_2",
    "msg_2",
    "ses_parent",
    1002,
    1003,
    JSON.stringify({ id: "prt_2", messageID: "msg_2", sessionID: "ses_parent", type: "text", text: "world" }),
  )
  db.prepare("INSERT INTO part VALUES (?,?,?,?,?,?)").run(
    "prt_3",
    "msg_3",
    "ses_child",
    1100,
    1101,
    JSON.stringify({ type: "text", text: "child" }),
  )
  db.prepare("INSERT INTO session_message VALUES (?,?,?,?,?,?,?)").run(
    "sm_1",
    "ses_parent",
    "user",
    1,
    1000,
    1000,
    JSON.stringify({ id: "sm_1", sessionID: "ses_parent", text: "hello" }),
  )
  db.close()
}

describe("OpenCode session migration", () => {
  test("dry-run reports counts without writing", async () => {
    const root = await tempDir()
    const sourceDb = path.join(root, "source.db")
    const targetDb = path.join(root, "target.db")
    const worktree = path.join(root, "work")
    createSourceDb(sourceDb, worktree)
    await initDatabase(targetDb)

    const report = await migrateSessions({ sourceDb, targetDb, dryRun: true, force: false })
    expect(report.status).toBe("dry-run")
    expect(report.items[0]?.count).toBe(2)
    expect(report.items[0]?.detail).toContain("sessions=2 messages=3 parts=3 projects=1")
    const target = new DatabaseSync(targetDb)
    expect((target.prepare("SELECT count(*) AS count FROM session").get() as { count: number }).count).toBe(0)
    target.close()
  })

  test("imports sessions, messages, parts and projects, preserves metadata and is idempotent", async () => {
    const root = await tempDir()
    const sourceDb = path.join(root, "source.db")
    const targetDb = path.join(root, "target.db")
    const worktree = path.join(root, "work")
    createSourceDb(sourceDb, worktree)
    await initDatabase(targetDb)
    const progress: string[] = []

    const report = await migrateSessions({
      sourceDb,
      targetDb,
      dryRun: false,
      force: false,
      onProgress: (item) => progress.push(`${item.phase}:${item.sessionsDone}/${item.sessionsTotal}`),
    })
    expect(report.failed).toBe(0)
    expect(report.status).toBe("imported")
    expect(progress.length).toBeGreaterThan(0)
    expect(progress.at(-1)).toBe("done:2/2")
    expect(statsOf(report).sessions).toMatchObject({ source: 2, imported: 2, skipped: 0, failed: 0 })
    expect(statsOf(report).messages).toMatchObject({ imported: 3, failed: 0 })
    expect(statsOf(report).parts).toMatchObject({ imported: 3, failed: 0 })
    expect(statsOf(report).sessionMessages).toMatchObject({ imported: 1, failed: 0 })

    const target = new DatabaseSync(targetDb)
    const project = target.prepare("SELECT * FROM project WHERE id = 'proj1'").get() as Record<string, unknown>
    expect(project.worktree).toBe(worktree)
    expect(project.name).toBe("Project One")
    expect(JSON.parse(String(project.sandboxes))).toEqual([worktree])

    const parent = target.prepare("SELECT * FROM session WHERE id = 'ses_parent'").get() as Record<string, unknown>
    expect(parent.title).toBe("Parent Session")
    expect(parent.slug).toBe("parent-session")
    expect(parent.share_url).toBeNull()
    expect(parent.parent_id).toBeNull()
    expect(parent.time_created).toBe(1000)
    expect(parent.time_updated).toBe(2000)
    expect(parent.time_compacting).toBe(1500)
    expect(parent.time_viewed).toBe(1600)
    expect(parent.summary_additions).toBe(10)
    expect(parent.summary_deletions).toBe(2)
    expect(parent.summary_files).toBe(3)
    expect(JSON.parse(String(parent.summary_diffs))[0].file).toBe("a.ts")
    expect(JSON.parse(String(parent.metadata))).toEqual({ tag: "keep" })
    expect(parent.cost).toBe(0.25)
    expect(parent.tokens_input).toBe(100)
    expect(parent.tokens_output).toBe(50)
    expect(parent.agent).toBe("build")
    expect(JSON.parse(String(parent.model))).toEqual({ id: "claude-sonnet-4", providerID: "anthropic", variant: "high" })
    expect(JSON.parse(String(parent.revert))).toMatchObject({ messageID: "msg_2", snapshot: "abc" })
    expect(JSON.parse(String(parent.permission))).toEqual({ edit: "ask" })

    const child = target.prepare("SELECT * FROM session WHERE id = 'ses_child'").get() as Record<string, unknown>
    expect(child.parent_id).toBe("ses_parent")
    expect(child.time_archived).toBe(2200)
    expect(child.path).toBe("sub")

    const message = target.prepare("SELECT * FROM message WHERE id = 'msg_2'").get() as Record<string, unknown>
    const messageData = JSON.parse(String(message.data))
    expect(messageData.role).toBe("assistant")
    expect(messageData.id).toBeUndefined()
    expect(messageData.sessionID).toBeUndefined()
    expect(message.time_created).toBe(1002)

    const part = target.prepare("SELECT * FROM part WHERE id = 'prt_2'").get() as Record<string, unknown>
    const partData = JSON.parse(String(part.data))
    expect(partData.text).toBe("world")
    expect(partData.id).toBeUndefined()
    expect(partData.messageID).toBeUndefined()
    expect(partData.sessionID).toBeUndefined()

    const sm = target.prepare("SELECT * FROM session_message WHERE id = 'sm_1'").get() as Record<string, unknown>
    expect(sm.type).toBe("user")
    expect(sm.seq).toBe(1)
    expect(JSON.parse(String(sm.data)).id).toBeUndefined()
    target.close()

    const second = await migrateSessions({ sourceDb, targetDb, dryRun: false, force: false })
    expect(second.failed).toBe(0)
    expect(statsOf(second).sessions).toMatchObject({ imported: 0, skipped: 2 })
    expect(statsOf(second).messages).toMatchObject({ imported: 0, skipped: 3 })
    expect(statsOf(second).parts).toMatchObject({ imported: 0, skipped: 3 })

    const targetAgain = new DatabaseSync(targetDb)
    expect((targetAgain.prepare("SELECT count(*) AS count FROM session").get() as { count: number }).count).toBe(2)
    expect((targetAgain.prepare("SELECT count(*) AS count FROM message").get() as { count: number }).count).toBe(3)
    expect((targetAgain.prepare("SELECT count(*) AS count FROM part").get() as { count: number }).count).toBe(3)
    targetAgain.close()

    const forced = await migrateSessions({ sourceDb, targetDb, dryRun: false, force: true })
    expect(forced.failed).toBe(0)
    expect(statsOf(forced).sessions).toMatchObject({ imported: 2, skipped: 0 })
    const targetForced = new DatabaseSync(targetDb)
    expect((targetForced.prepare("SELECT count(*) AS count FROM message").get() as { count: number }).count).toBe(3)
    targetForced.close()
  })

  test("handles schema variants with alternate table and column names", async () => {
    const root = await tempDir()
    const sourceDb = path.join(root, "variant.db")
    const targetDb = path.join(root, "target.db")
    const worktree = path.join(root, "variant-work")
    const source = new DatabaseSync(sourceDb)
    source.exec(`
      CREATE TABLE sessions (id TEXT PRIMARY KEY, projectID TEXT, parentID TEXT, title TEXT, directory TEXT, timeCreated INTEGER, timeUpdated INTEGER);
      CREATE TABLE messages (id TEXT PRIMARY KEY, sessionID TEXT, timeCreated INTEGER, timeUpdated INTEGER, role TEXT, text TEXT);
      CREATE TABLE parts (id TEXT PRIMARY KEY, messageID TEXT, sessionID TEXT, timeCreated INTEGER, timeUpdated INTEGER, data TEXT);
    `)
    source
      .prepare("INSERT INTO sessions VALUES (?,?,?,?,?,?,?)")
      .run("ses_variant", "proj-variant", null, "Variant Session", worktree, 500, 600)
    source
      .prepare("INSERT INTO messages VALUES (?,?,?,?,?,?)")
      .run("msg_variant", "ses_variant", 500, 501, "user", "from variant")
    source
      .prepare("INSERT INTO parts VALUES (?,?,?,?,?,?)")
      .run("prt_variant", "msg_variant", "ses_variant", 500, 501, JSON.stringify({ type: "text", text: "variant part" }))
    source.close()
    await initDatabase(targetDb)

    const report = await migrateSessions({ sourceDb, targetDb, dryRun: false, force: false })
    expect(report.failed).toBe(0)
    expect(statsOf(report).sessions.imported).toBe(1)
    expect(statsOf(report).messages.imported).toBe(1)
    expect(statsOf(report).parts.imported).toBe(1)
    const target = new DatabaseSync(targetDb)
    const session = target.prepare("SELECT * FROM session WHERE id = 'ses_variant'").get() as Record<string, unknown>
    expect(session.title).toBe("Variant Session")
    expect(session.project_id).toBe("proj-variant")
    const project = target.prepare("SELECT * FROM project WHERE id = 'proj-variant'").get() as Record<string, unknown>
    expect(project.worktree).toBe(worktree)
    const message = target.prepare("SELECT * FROM message WHERE id = 'msg_variant'").get() as Record<string, unknown>
    expect(JSON.parse(String(message.data))).toMatchObject({ role: "user", text: "from variant" })
    const part = target.prepare("SELECT * FROM part WHERE id = 'prt_variant'").get() as Record<string, unknown>
    expect(JSON.parse(String(part.data))).toMatchObject({ type: "text", text: "variant part" })
    target.close()
  })

  test("accepts OpenCode session export JSON", async () => {
    const root = await tempDir()
    const exportFile = path.join(root, "export.json")
    const targetDb = path.join(root, "target.db")
    const worktree = path.join(root, "export-work")
    await fs.writeFile(
      exportFile,
      JSON.stringify({
        info: {
          id: "ses_export",
          slug: "exported",
          projectID: "proj-export",
          directory: worktree,
          title: "Exported Session",
          version: "2.0.0",
          time: { created: 1000, updated: 2000 },
          summary: { additions: 4, deletions: 1, files: 1 },
          revert: { messageID: "msg_export", snapshot: "snap" },
        },
        messages: [
          {
            info: { id: "msg_export", role: "user", time: { created: 1000, updated: 1001 } },
            parts: [{ id: "prt_export", type: "text", text: "exported prompt" }],
          },
        ],
      }),
    )
    await initDatabase(targetDb)

    const dry = await migrateSessions({ exportFiles: [exportFile], targetDb, dryRun: true, force: false })
    expect(dry.status).toBe("dry-run")
    expect(dry.items[0]?.count).toBe(1)

    const report = await migrateSessions({ exportFiles: [exportFile], targetDb, dryRun: false, force: false })
    expect(report.failed).toBe(0)
    expect(statsOf(report).sessions.imported).toBe(1)
    expect(statsOf(report).messages.imported).toBe(1)
    expect(statsOf(report).parts.imported).toBe(1)
    const target = new DatabaseSync(targetDb)
    const session = target.prepare("SELECT * FROM session WHERE id = 'ses_export'").get() as Record<string, unknown>
    expect(session.title).toBe("Exported Session")
    expect(session.parent_id).toBeNull()
    expect(session.summary_additions).toBe(4)
    expect(JSON.parse(String(session.revert))).toMatchObject({ messageID: "msg_export" })
    const part = target.prepare("SELECT * FROM part WHERE id = 'prt_export'").get() as Record<string, unknown>
    expect(JSON.parse(String(part.data))).toMatchObject({ type: "text", text: "exported prompt" })
    target.close()

    const second = await migrateSessions({ exportFiles: [exportFile], targetDb, dryRun: false, force: false })
    expect(second.failed).toBe(0)
    expect(statsOf(second).sessions.imported).toBe(0)
  })
})
