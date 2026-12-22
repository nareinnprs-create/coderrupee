import { describe, expect, test } from "bun:test"
import fs from "node:fs/promises"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"
import { migrateWorkspace } from "../../src/migration/workspace"
import { initDatabase, tempDir } from "./helpers"

describe("OpenCode workspace metadata migration", () => {
  test("copies artifacts and imports worktree/workspace/completed shell records", async () => {
    const root = await tempDir()
    const sourceData = path.join(root, "opencode-data")
    const targetData = path.join(root, "coderrupee-data")
    const sourceDb = path.join(sourceData, "opencode.db")
    const targetDb = path.join(root, "coderrupee.db")
    const worktree = path.join(root, "work")
    const worktree2 = path.join(root, "work-2")

    await fs.mkdir(path.join(sourceData, "tool-output"), { recursive: true })
    await fs.writeFile(path.join(sourceData, "tool-output", "tool_1.txt"), "tool output")
    await fs.mkdir(path.join(sourceData, "repos", "github.com", "org", "repo"), { recursive: true })
    await fs.writeFile(path.join(sourceData, "repos", "github.com", "org", "repo", "README.md"), "repo cache")
    await fs.mkdir(path.join(sourceData, "snapshot", "proj1", "hash"), { recursive: true })
    await fs.writeFile(path.join(sourceData, "snapshot", "proj1", "hash", "HEAD"), "ref: refs/heads/main\n")

    const source = new DatabaseSync(sourceDb)
    source.exec(`
      CREATE TABLE project_directory (project_id TEXT, directory TEXT, type TEXT, strategy TEXT, time_created INTEGER);
      CREATE TABLE worktree (project_id TEXT, directory TEXT, strategy TEXT, time_created INTEGER);
      CREATE TABLE workspace (id TEXT PRIMARY KEY, type TEXT, name TEXT, branch TEXT, directory TEXT, extra TEXT, project_id TEXT, time_used INTEGER);
      CREATE TABLE shell (id TEXT PRIMARY KEY, directory TEXT, status TEXT, command TEXT, cwd TEXT, shell TEXT, file TEXT, pid INTEGER, "exit" INTEGER, signal TEXT, metadata TEXT, time_started INTEGER, time_completed INTEGER);
    `)
    source.prepare("INSERT INTO project_directory VALUES (?,?,?,?,?)").run("proj1", worktree, "root", "git", 100)
    source.prepare("INSERT INTO worktree VALUES (?,?,?,?)").run("proj1", worktree2, "git", 200)
    source.prepare("INSERT INTO workspace VALUES (?,?,?,?,?,?,?,?)").run(
      "wrk_1",
      "worktree",
      "Feature",
      "feature/x",
      worktree2,
      JSON.stringify({ extra: true }),
      "proj1",
      300,
    )
    const insertShell = source.prepare("INSERT INTO shell VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
    insertShell.run("sh_done", worktree, "exited", "echo hi", worktree, "/bin/bash", "/tmp/sh_done.log", 123, 0, null, JSON.stringify({ sessionID: "ses_1" }), 400, 500)
    insertShell.run("sh_running", worktree, "running", "sleep 100", worktree, "/bin/bash", "/tmp/sh_running.log", 124, null, null, "{}", 450, null)
    source.close()

    await initDatabase(targetDb)
    const target = new DatabaseSync(targetDb)
    target.prepare("INSERT INTO project (id, worktree, time_created, time_updated, sandboxes) VALUES (?,?,?,?,?)").run(
      "proj1",
      worktree,
      1,
      1,
      "[]",
    )
    target.close()

    const dry = await migrateWorkspace({
      dataDirs: [sourceData],
      targetDataDir: targetData,
      sourceDb,
      targetDb,
      dryRun: true,
      force: false,
    })
    expect(dry.status).toBe("dry-run")
    await expect(fs.stat(path.join(targetData, "tool-output", "tool_1.txt"))).rejects.toThrow()

    const report = await migrateWorkspace({
      dataDirs: [sourceData],
      targetDataDir: targetData,
      sourceDb,
      targetDb,
      dryRun: false,
      force: false,
    })
    expect(report.failed).toBe(0)
    expect(report.status).toBe("imported")
    expect(await fs.readFile(path.join(targetData, "tool-output", "tool_1.txt"), "utf8")).toBe("tool output")
    expect(await fs.readFile(path.join(targetData, "repos", "github.com", "org", "repo", "README.md"), "utf8")).toBe("repo cache")
    expect(await fs.readFile(path.join(targetData, "snapshot", "proj1", "hash", "HEAD"), "utf8")).toContain("refs/heads/main")

    const targetCheck = new DatabaseSync(targetDb)
    const dirs = targetCheck.prepare("SELECT * FROM project_directory WHERE project_id = 'proj1'").all() as Array<Record<string, unknown>>
    expect(dirs).toHaveLength(1)
    expect(dirs[0]?.directory).toBe(worktree)
    const worktrees = targetCheck.prepare("SELECT * FROM worktree WHERE project_id = 'proj1'").all() as Array<Record<string, unknown>>
    expect(worktrees).toHaveLength(1)
    expect(worktrees[0]?.directory).toBe(worktree2)
    const workspaces = targetCheck.prepare("SELECT * FROM workspace WHERE id = 'wrk_1'").all() as Array<Record<string, unknown>>
    expect(workspaces).toHaveLength(1)
    expect(workspaces[0]?.name).toBe("Feature")
    const shells = targetCheck.prepare("SELECT * FROM shell").all() as Array<Record<string, unknown>>
    expect(shells.map((shell) => shell.id)).toEqual(["sh_done"])
    expect(shells[0]?.exit).toBe(0)
    targetCheck.close()
    expect(report.notes.join("\n")).toContain("1 running shell record(s) were not migrated")
    expect(report.stats?.shellsSkippedRunning).toBe(1)

    const again = await migrateWorkspace({
      dataDirs: [sourceData],
      targetDataDir: targetData,
      sourceDb,
      targetDb,
      dryRun: false,
      force: false,
    })
    expect(again.failed).toBe(0)
    expect(again.imported).toBe(0)
  })

  test("skips cleanly when no workspace artifacts exist", async () => {
    const root = await tempDir()
    const report = await migrateWorkspace({
      dataDirs: [path.join(root, "missing")],
      targetDataDir: path.join(root, "target"),
      dryRun: false,
      force: false,
    })
    expect(report.status).toBe("skipped")
    expect(report.failed).toBe(0)
  })
})
