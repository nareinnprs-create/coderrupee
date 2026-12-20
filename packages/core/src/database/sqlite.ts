export * as Sqlite from "./sqlite"

import { spawnSync } from "node:child_process"
import { chmodSync, closeSync, existsSync, openSync } from "node:fs"
import { Context } from "effect"
import type { drizzle } from "drizzle-orm/bun-sqlite"

export type DrizzleClient = ReturnType<typeof drizzle>
export class Native extends Context.Service<Native, unknown>()("@coderrupee/core/database/SqliteNative") {}
export class Drizzle extends Context.Service<Drizzle, DrizzleClient>()("@coderrupee/core/database/SqliteDrizzle") {}

let windowsOwnerSid: string | null | undefined

function restrictFileWindows(filename: string) {
  if (windowsOwnerSid === undefined) {
    const result = spawnSync("whoami", ["/user", "/fo", "csv", "/nh"], { encoding: "utf8", windowsHide: true })
    windowsOwnerSid = result.status === 0 ? (result.stdout.match(/"(S-\d+(?:-\d+)+)"/)?.[1] ?? null) : null
  }
  if (!windowsOwnerSid) return
  // /reset drops explicit ACEs, then /inheritance:r drops inherited ones; best effort because
  // filesystems without ACLs and hosts without icacls keep the inherited directory permissions.
  const reset = spawnSync("icacls", [filename, "/reset"], { stdio: "ignore", windowsHide: true })
  if (reset.error || reset.status !== 0) return
  const restrict = spawnSync(
    "icacls",
    [
      filename,
      "/inheritance:r",
      "/grant:r",
      `*${windowsOwnerSid}:F`,
      "/grant:r",
      "*S-1-5-18:F",
      "/grant:r",
      "*S-1-5-32-544:F",
    ],
    { stdio: "ignore", windowsHide: true },
  )
  if (restrict.error || restrict.status !== 0) return
}

// SQLite creates new sidecars with the database's mode, but does not tighten existing sidecars.
// On Windows, SQLite creates sidecars with the directory's inherited ACL instead, so pre-create
// missing sidecars with a restricted ACL before SQLite opens them.
export function restrictToOwner(filename: string, create: boolean, wal = true) {
  if (filename === ":memory:") return
  if (process.platform === "win32") {
    if (create && !existsSync(filename)) closeSync(openSync(filename, "a"))
    if (create && wal) {
      for (const suffix of ["-wal", "-shm"]) {
        if (!existsSync(filename + suffix)) closeSync(openSync(filename + suffix, "a"))
      }
    }
    for (const suffix of ["", "-wal", "-shm"]) {
      if (existsSync(filename + suffix)) restrictFileWindows(filename + suffix)
    }
    return
  }
  // Opening and closing an existing database can release another connection's POSIX locks.
  // Create missing files synchronously so another fiber cannot open one before it is restricted.
  if (create && !existsSync(filename)) closeSync(openSync(filename, "a", 0o600))
  chmodSync(filename, 0o600)
  for (const suffix of ["-wal", "-shm"]) {
    try {
      chmodSync(filename + suffix, 0o600)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error
    }
  }
}
