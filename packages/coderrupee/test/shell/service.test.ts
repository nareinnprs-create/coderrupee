import { describe, expect } from "bun:test"
import { Context, Duration, Effect, Layer } from "effect"
import { mkdtemp, rm, utimes, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { Database } from "@coderrupee/core/database/database"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { ShellTable } from "@coderrupee/core/shell/sql"
import { eq } from "drizzle-orm"
import { testEffect } from "../lib/effect"
import { pollWithTimeout } from "../lib/effect"
import { ShellService } from "@/shell/service"

const it = testEffect(LayerNode.compile(LayerNode.group([ShellService.node, Database.node])))

describe("shell service", () => {
  it.live("runs a command, captures its output, and reports exit", () =>
    Effect.gen(function* () {
      const shells = yield* ShellService.Service
      const directory = process.cwd()

      const info = yield* shells.create(directory, { command: "echo hello-shell" })
      expect(info.status).toBe("running")

      const finished = yield* pollWithTimeout(
        Effect.gen(function* () {
          const current = yield* shells.get(directory, info.id)
          return current.status === "running" ? undefined : current
        }),
        "shell command never exited",
      )
      expect(finished.status).toBe("exited")

      const page = yield* shells.output(directory, info.id)
      expect(page.output).toContain("hello-shell")
      expect(page.cursor).toBe(page.size)
      expect(page.truncated).toBe(false)

      yield* shells.remove(directory, info.id)
      const missing = yield* Effect.exit(shells.get(directory, info.id))
      expect(missing._tag).toBe("Failure")
    }),
  )

  it.live("lists only running commands for the requested directory", () =>
    Effect.gen(function* () {
      const shells = yield* ShellService.Service
      const directory = process.cwd()

      const info = yield* shells.create(directory, { command: "sleep 5" })
      const running = yield* shells.list(directory)
      expect(running.map((entry) => entry.id)).toContain(info.id)

      const other = yield* shells.list(`${directory}/somewhere-else`)
      expect(other).toEqual([])

      yield* shells.remove(directory, info.id)
    }),
  )

  it.live(
    "keeps timeout output and reports the killed process exit",
    () =>
      Effect.gen(function* () {
        const shells = yield* ShellService.Service
        const directory = process.cwd()
        const info = yield* shells.create(directory, {
          command:
            process.platform === "win32"
              ? "Write-Output partial-timeout; Start-Sleep -Seconds 30"
              : "printf 'partial-timeout\\n'; sleep 30",
          timeout: 8_000,
        })
        const finished = yield* pollWithTimeout(
          Effect.gen(function* () {
            const current = yield* shells.get(directory, info.id)
            return current.status === "running" ? undefined : current
          }),
          "timed out shell command never exited",
          "10 seconds",
        )

        expect(finished.status).toBe("timeout")
        expect(finished.time.completed).toBeDefined()
        expect(finished.exit !== undefined || finished.signal !== undefined).toBe(true)

        const page = yield* shells.output(directory, info.id)
        expect(page.output).toContain("partial-timeout")

        yield* shells.remove(directory, info.id)
      }),
    15_000,
  )

  it.live("persists exited command records across service instances", () =>
    Effect.gen(function* () {
      const shells = yield* ShellService.Service
      const database = yield* Database.Service
      const directory = process.cwd()

      const info = yield* shells.create(directory, { command: "echo persisted-shell" })
      const finished = yield* pollWithTimeout(
        Effect.gen(function* () {
          const current = yield* shells.get(directory, info.id)
          return current.status === "running" ? undefined : current
        }),
        "shell command never exited",
      )
      expect(finished.status).toBe("exited")

      const row = yield* database.db
        .select()
        .from(ShellTable)
        .where(eq(ShellTable.id, info.id))
        .get()
        .pipe(Effect.orDie)
      expect(row?.status).toBe("exited")

      const context = yield* Layer.build(
        Layer.fresh(ShellService.layer.pipe(Layer.provide(Layer.succeed(Database.Service, database)))),
      )
      const restarted = Context.get(context, ShellService.Service)
      const restored = yield* restarted.get(directory, info.id)
      expect(restored.status).toBe("exited")
      const page = yield* restarted.output(directory, info.id)
      expect(page.output).toContain("persisted-shell")

      yield* restarted.remove(directory, info.id)
      const missing = yield* Effect.exit(restarted.get(directory, info.id))
      expect(missing._tag).toBe("Failure")
    }),
  )

  it.live("removes expired capture files during cleanup", () =>
    Effect.gen(function* () {
      const root = yield* Effect.promise(() => mkdtemp(path.join(os.tmpdir(), "coderrupee-shell-cleanup-")))
      yield* Effect.addFinalizer(() => Effect.promise(() => rm(root, { recursive: true, force: true })))
      const old = path.join(root, "sh_old.txt")
      const recent = path.join(root, "sh_recent.txt")
      const unrelated = path.join(root, "notes.txt")
      yield* Effect.promise(async () => {
        await writeFile(old, "old")
        await writeFile(recent, "recent")
        await writeFile(unrelated, "unrelated")
        const expired = new Date(Date.now() - Duration.toMillis(Duration.days(8)))
        await utimes(old, new Date(), expired)
        await utimes(unrelated, new Date(), expired)
      })

      yield* ShellService.cleanup({ directory: root, retention: Duration.days(7) })

      const exists = (file: string) =>
        Effect.promise(() =>
          Bun.file(file)
            .exists(),
        )
      expect(yield* exists(old)).toBe(false)
      expect(yield* exists(recent)).toBe(true)
      expect(yield* exists(unrelated)).toBe(true)
    }),
  )
})
