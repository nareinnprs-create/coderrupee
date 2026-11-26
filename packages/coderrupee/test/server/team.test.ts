import { NodeHttpServer, NodeServices } from "@effect/platform-node"
import { afterAll, describe, expect, test } from "bun:test"
import { Config, Effect, Layer } from "effect"
import { HttpClient, HttpClientRequest, HttpRouter, HttpServer } from "effect/http"
import { layerWebSocketConstructorGlobal } from "effect/socket/Socket"
import { Team } from "../../src/server/team"
import { claimFor, releaseFor } from "../../src/server/team"
import { SessionPaths } from "../../src/server/routes/instance/httpapi/groups/session"
import { createRoutes } from "../../src/server/routes/instance/httpapi/server"
import { resetDatabase } from "../fixture/db"
import { tmpdirScoped } from "../fixture/fixture"
import { testEffect } from "../lib/effect"

const TOKENS: Record<string, string> = {
  "cra_ada": "ada@team",
  "cra_grace": "grace@team",
}

const AUDIT: Record<string, unknown>[] = []

const control = Bun.serve({
  port: 0,
  async fetch(request) {
    if (new URL(request.url).pathname === "/api/audit") {
      const body = (await request.json()) as { rows?: Record<string, unknown>[] }
      AUDIT.push(...(body.rows ?? []))
      return Response.json({ rows: body.rows?.length ?? 0 })
    }
    const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "")
    const owner = TOKENS[token]
    return owner
      ? Response.json({ owner })
      : Response.json({ error: "unauthorized" }, { status: 401 })
  },
})

process.env.CODERRUPEE_API_URL = `http://127.0.0.1:${control.port}`
process.env.CODERRUPEE_SERVICE_TOKEN = "test-service"

afterAll(() => {
  control.stop(true)
  Team.reset()
  delete process.env.CODERRUPEE_API_URL
  delete process.env.CODERRUPEE_SERVICE_TOKEN
})

const served: Layer.Layer<never, Config.ConfigError, HttpServer.HttpServer> = HttpRouter.serve(
  createRoutes({ hostname: "0.0.0.0" }),
  {
    disableListenLog: true,
    disableLogger: true,
  },
)

const layer = served.pipe(
  Layer.provide(layerWebSocketConstructorGlobal),
  Layer.provideMerge(NodeHttpServer.layerTest),
  Layer.provideMerge(NodeServices.layer),
)

const testStateLayer = Layer.effectDiscard(
  Effect.gen(function* () {
    yield* Effect.promise(() => resetDatabase())
    yield* Effect.addFinalizer(() => Effect.promise(() => resetDatabase()))
  }),
)

const it = testEffect(Layer.mergeAll(testStateLayer, layer))

const get = (path: string, token?: string) =>
  HttpClientRequest.get(path).pipe(
    token ? HttpClientRequest.setHeader("x-coderrupee-attach-token", token) : (request) => request,
    HttpClient.execute,
  )

const post = (path: string, body: unknown, token?: string) =>
  HttpClientRequest.post(path).pipe(
    HttpClientRequest.bodyJsonUnsafe(body),
    token ? HttpClientRequest.setHeader("x-coderrupee-attach-token", token) : (request) => request,
    HttpClient.execute,
  )

describe("team attach auth", () => {  it.live("rejects a team server request with no token or a bad token", () =>
    Effect.gen(function* () {
      Team.reset()
      const missing = yield* get("/team/presence")
      const bad = yield* get("/team/presence", "cra_wrong")

      expect(missing.status).toBe(401)
      expect(bad.status).toBe(401)
    }),
  )

  it.live("resolves the owner and lists them as online", () =>
    Effect.gen(function* () {
      Team.reset()
      const response = yield* get("/team/presence", "cra_ada")
      const body = (yield* response.json) as { users: { owner: string }[] }

      expect(response.status).toBe(200)
      expect(body.users.map((user) => user.owner)).toContain("ada@team")
    }),
  )

  it.live("keeps claims per owner and reports the conflict with its ETA", () =>
    Effect.gen(function* () {
      Team.reset()
      const claimed = yield* post("/team/claims", { path: "src/session", eta: "20m" }, "cra_ada")
      const conflicted = yield* post("/team/claims", { path: "src/session/prompt.ts" }, "cra_grace")

      expect(claimed.status).toBe(200)
      expect(conflicted.status).toBe(200)
      expect(yield* conflicted.json).toMatchObject({
        conflict: { owner: "ada@team", path: "src/session", eta: "20m" },
      })
    }),
  )

  it.live("guards the v2 API with the same attach token", () =>
    Effect.gen(function* () {
      Team.reset()
      const missing = yield* get("/api/health")
      const good = yield* get("/api/health", "cra_ada")

      expect(missing.status).toBe(401)
      expect(good.status).toBe(200)
    }),
  )

  it.live("records the resolved owner on the session it creates", () =>
    Effect.gen(function* () {
      Team.reset()
      const dir = yield* tmpdirScoped({ git: true })
      const response = yield* HttpClientRequest.post(SessionPaths.create).pipe(
        HttpClientRequest.bodyJsonUnsafe({ title: "team session" }),
        HttpClientRequest.setHeader("x-coderrupee-directory", dir),
        HttpClientRequest.setHeader("x-coderrupee-attach-token", "cra_ada"),
        HttpClient.execute,
      )
      const session = (yield* response.json) as { metadata?: { owner?: string }; id: string }

      expect(response.status).toBe(200)
      expect(session.metadata?.owner).toBe("ada@team")

      // The prompt route audits before it runs the model; a failure to run is fine here.
      yield* HttpClientRequest.post(SessionPaths.prompt.replace(":sessionID", session.id)).pipe(
        HttpClientRequest.bodyJsonUnsafe({ parts: [{ type: "text", text: "hello team" }] }),
        HttpClientRequest.setHeader("x-coderrupee-directory", dir),
        HttpClientRequest.setHeader("x-coderrupee-attach-token", "cra_ada"),
        HttpClient.execute,
        Effect.timeout("3 seconds"),
        Effect.catchCause(() => Effect.void),
      )
      yield* Effect.sleep("200 millis")

      expect(AUDIT).toContainEqual(
        expect.objectContaining({ sessionID: session.id, owner: "ada@team", kind: "prompt", detail: "hello team" }),
      )
    }),
  )
})

test("claims are per owner and cover nested paths", () => {
  Team.reset()
  const first = claimFor({ path: "src/session", owner: "ada", eta: "10m" })
  expect(first.conflict).toBeUndefined()

  const second = claimFor({ path: "src/session/prompt.ts", owner: "grace" })
  expect(second.conflict).toMatchObject({ owner: "ada", path: "src/session", eta: "10m" })

  expect(releaseFor({ path: "src/session", owner: "grace" })).toBe(false)
  expect(releaseFor({ path: "src/session", owner: "ada" })).toBe(true)
  expect(claimFor({ path: "src/session/prompt.ts", owner: "grace" }).conflict).toBeUndefined()
})
