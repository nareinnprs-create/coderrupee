import { describe, expect } from "bun:test"
import { Effect } from "effect"
import { testEffect } from "../lib/effect"
import { pollWithTimeout } from "../lib/effect"
import { ShellService } from "@/shell/service"

const it = testEffect(ShellService.defaultLayer)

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
})
