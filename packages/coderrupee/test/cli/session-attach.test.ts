// Attach (--server) flows for the session CLI commands: list, delete,
// export, import. Spawns the real CLI binary against a Bun.serve mock so the
// argv → fetch → exit-code path is exercised without booting a full server.
// The mock only serves the V2 endpoints the attach flows call.
import { describe, expect } from "bun:test"
import { Effect } from "effect"
import { cliIt } from "../lib/cli-process"

const updated = new Date().toLocaleString()

describe("session CLI attach", () => {
  cliIt.live(
    "session list --server renders top-level sessions only",
    ({ coderrupee }) =>
      Effect.gen(function* () {
        const server = Bun.serve({
          port: 0,
          fetch(request) {
            const url = new URL(request.url)
            if (url.pathname === "/api/session") {
              return Response.json({
                data: [
                  {
                    id: "ses_top",
                    title: "Top level",
                    time: { created: 1, updated: 2 },
                    projectID: "global",
                    location: { directory: "/project" },
                  },
                  {
                    id: "ses_child",
                    title: "Child session",
                    parentID: "ses_top",
                    time: { created: 1, updated: 2 },
                    projectID: "global",
                    location: { directory: "/project" },
                  },
                ],
                cursor: {},
              })
            }
            return new Response("Not found", { status: 404 })
          },
        })

        try {
          const result = yield* coderrupee.spawn(["session", "list", "--server", server.url.toString()])
          expect(result.exitCode).toBe(0)
          expect(result.stdout).toContain("ses_top")
          expect(result.stdout).toContain("Top level")
          expect(result.stdout).not.toContain("ses_child")
        } finally {
          server.stop(true)
        }
      }),
    60_000,
  )

  cliIt.live(
    "session delete --server removes a session and fails on missing ones",
    ({ coderrupee }) =>
      Effect.gen(function* () {
        const deleted: string[] = []
        const server = Bun.serve({
          port: 0,
          fetch(request) {
            const url = new URL(request.url)
            if (request.method === "DELETE" && url.pathname.startsWith("/api/session/")) {
              const sessionID = url.pathname.slice("/api/session/".length)
              if (sessionID === "ses_missing") return new Response(null, { status: 404 })
              deleted.push(sessionID)
              return new Response(null, { status: 204 })
            }
            return new Response("Not found", { status: 404 })
          },
        })

        try {
          const ok = yield* coderrupee.spawn(["session", "delete", "ses_gone", "--server", server.url.toString()])
          expect(ok.exitCode).toBe(0)
          expect(ok.stderr).toContain("Session ses_gone deleted")
          expect(deleted).toEqual(["ses_gone"])

          const missing = yield* coderrupee.spawn([
            "session",
            "delete",
            "ses_missing",
            "--server",
            server.url.toString(),
          ])
          expect(missing.exitCode).toBe(1)
          expect(missing.stderr).toContain("Session not found")
        } finally {
          server.stop(true)
        }
      }),
    60_000,
  )

  cliIt.live(
    "export --server writes sanitized or raw JSON to stdout",
    ({ coderrupee }) =>
      Effect.gen(function* () {
        const server = Bun.serve({
          port: 0,
          fetch(request) {
            const url = new URL(request.url)
            if (url.pathname === "/api/session/ses_top/export") {
              const sanitize = url.searchParams.get("sanitize") === "true"
              return Response.json({
                data: {
                  info: { id: "ses_top", title: sanitize ? "[redacted]" : "Top level" },
                  messages: [],
                },
              })
            }
            if (url.pathname === "/api/session/ses_missing/export") return new Response(null, { status: 404 })
            return new Response("Not found", { status: 404 })
          },
        })

        try {
          const ok = yield* coderrupee.spawn(["export", "ses_top", "--server", server.url.toString()])
          expect(ok.exitCode).toBe(0)
          expect(JSON.parse(ok.stdout)).toEqual({
            data: { info: { id: "ses_top", title: "Top level" }, messages: [] },
          })

          const redacted = yield* coderrupee.spawn([
            "export",
            "ses_top",
            "--sanitize",
            "--server",
            server.url.toString(),
          ])
          expect(redacted.exitCode).toBe(0)
          expect(JSON.parse(redacted.stdout).data.info.title).toBe("[redacted]")

          const missing = yield* coderrupee.spawn(["export", "ses_missing", "--server", server.url.toString()])
          expect(missing.exitCode).toBe(1)
          expect(missing.stderr).toContain("Session not found")
        } finally {
          server.stop(true)
        }
      }),
    60_000,
  )

  cliIt.live(
    "import --server reports an existing session without failing",
    ({ home, coderrupee }) =>
      Effect.gen(function* () {
        const file = `${home}/session.json`
        yield* Effect.promise(() =>
          Bun.write(
            file,
            JSON.stringify({
              info: {
                id: "ses_imported",
                projectID: "global",
                title: "Imported",
                cost: 0,
                tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
                time: { created: 1, updated: 2 },
                location: { directory: home },
              },
              messages: [],
            }),
          ),
        )
        let imported: unknown
        const server = Bun.serve({
          port: 0,
          fetch: (request) => {
            const url = new URL(request.url)
            if (url.pathname === "/api/session/import") {
              if (imported !== undefined) return new Response(null, { status: 409 })
              imported = request
              return Response.json({ data: { id: "ses_imported" } })
            }
            return new Response("Not found", { status: 404 })
          },
        })

        try {
          const first = yield* coderrupee.spawn(["import", file, "--server", server.url.toString()])
          expect(first.exitCode).toBe(0)
          expect(first.stdout).toContain("Imported session: ses_imported")

          const second = yield* coderrupee.spawn(["import", file, "--server", server.url.toString()])
          expect(second.exitCode).toBe(0)
          expect(second.stdout).toBe("")
          expect(second.stderr).toContain("Session already exists")
        } finally {
          server.stop(true)
        }
      }),
    60_000,
  )
})
