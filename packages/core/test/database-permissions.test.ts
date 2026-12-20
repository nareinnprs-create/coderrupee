import { describe, expect, test } from "bun:test"
import { spawnSync } from "node:child_process"
import { chmod, stat, writeFile } from "node:fs/promises"
import { Effect, Layer } from "effect"
import path from "path"
import { SqlClient } from "effect/sql/SqlClient"
import { SqliteBun } from "@coderrupee/core/database/sqlite.bun"
import { SqliteNode } from "@coderrupee/core/database/sqlite.node"
import { tmpdir } from "./fixture/tmpdir"

const allowedWindowsSids = new Set(["S-1-5-18", "S-1-5-32-544"])

const windowsAcl = (filenames: string[]) => {
  const script = `
$paths = $env:CR_ACL_PATHS | ConvertFrom-Json
$me = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
$files = @(foreach ($p in $paths) {
  $acl = [System.IO.File]::GetAccessControl($p)
  $sids = @($acl.Access | ForEach-Object {
    if ($_.IdentityReference -is [System.Security.Principal.SecurityIdentifier]) { $_.IdentityReference.Value }
    else { $_.IdentityReference.Translate([System.Security.Principal.SecurityIdentifier]).Value }
  })
  @{ path = $p; protected = $acl.AreAccessRulesProtected; sids = $sids }
})
@{ me = $me; files = $files } | ConvertTo-Json -Depth 5 -Compress
`
  const result = spawnSync("powershell", ["-NoProfile", "-NonInteractive", "-Command", script], {
    encoding: "utf8",
    env: { ...process.env, CR_ACL_PATHS: JSON.stringify(filenames) },
    windowsHide: true,
  })
  if (result.status !== 0) throw new Error(result.stderr || "ACL read failed")
  return JSON.parse(result.stdout) as {
    me: string
    files: Array<{ path: string; protected: boolean; sids: string[] }>
  }
}

const grantEveryone = (target: string, perms = "F") => {
  const result = spawnSync("icacls", [target, "/grant", `*S-1-1-0:${perms}`], {
    stdio: "ignore",
    windowsHide: true,
  })
  if (result.error || result.status !== 0) throw new Error(`icacls failed for ${target}`)
}

const expectOwnerOnly = async (filename: string) => {
  const files = ["", "-wal", "-shm"].map((suffix) => filename + suffix)
  if (process.platform === "win32") {
    const acl = windowsAcl(files)
    expect(acl.files).toHaveLength(files.length)
    for (const file of acl.files) {
      expect(file.protected).toBe(true)
      expect(file.sids).toContain(acl.me)
      for (const sid of file.sids) expect(sid === acl.me || allowedWindowsSids.has(sid)).toBe(true)
    }
    return
  }
  const modes = await Promise.all(files.map(async (file) => (await stat(file)).mode & 0o777))
  expect(modes).toEqual([0o600, 0o600, 0o600])
}

// Check while the connection is open: SQLite may remove the sidecars on close.
// A write primes WAL so the -wal/-shm sidecars exist even on fresh databases.
const expectOwnerOnlyWhileOpen = (make: (filename: string) => Layer.Layer<SqlClient>, filename: string) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const client = yield* SqlClient
        const connection = yield* client.reserve
        yield* connection.execute("CREATE TABLE IF NOT EXISTS warm (id INTEGER)", [], undefined)
        yield* connection.execute("INSERT INTO warm (id) VALUES (1)", [], undefined)
        yield* Effect.promise(() => expectOwnerOnly(filename))
      }).pipe(Effect.provide(make(filename))),
    ),
  )

// Older Bun releases ship no node:sqlite builtin; the specifier is computed so
// Bun's transpiler cannot resolve the builtin at module-graph collection time.
let nodeSqliteAvailable = false
try {
  await import("node" + ":sqlite")
  nodeSqliteAvailable = true
} catch {
  nodeSqliteAvailable = false
}

describe("database file permissions", () => {
  const clients: Array<readonly [string, (filename: string) => Layer.Layer<SqlClient>]> = [
    ["bun", (filename) => SqliteBun.layer({ filename })],
  ]
  if (nodeSqliteAvailable) clients.push(["node", (filename) => SqliteNode.layer({ filename })])

  for (const [name, make] of clients) {
    test(`${name} client creates the database and sidecars readable only by the owner`, async () => {
      await using tmp = await tmpdir()
      // Make the directory permissive so newly created files would inherit open access without tightening.
      if (process.platform === "win32") grantEveryone(tmp.path, "(OI)(CI)F")
      const filename = path.join(tmp.path, "coderrupee.db")
      await expectOwnerOnlyWhileOpen(make, filename)
    })

    test(`${name} client tightens an existing database and sidecars`, async () => {
      await using tmp = await tmpdir()
      const filename = path.join(tmp.path, "coderrupee.db")
      await Promise.all(
        ["", "-wal", "-shm"].map(async (suffix) => {
          await writeFile(filename + suffix, "")
          await chmod(filename + suffix, 0o644)
          if (process.platform === "win32") grantEveryone(filename + suffix)
        }),
      )
      if (process.platform === "win32") grantEveryone(tmp.path, "(OI)(CI)F")
      await expectOwnerOnlyWhileOpen(make, filename)
    })
  }
})
