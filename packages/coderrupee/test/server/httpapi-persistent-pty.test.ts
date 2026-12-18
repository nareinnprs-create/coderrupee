import { afterEach, describe, expect } from "bun:test"
import { Config as EffectConfig, Effect, Layer, Queue } from "effect"
import { NodeHttpServer, NodeServices } from "@effect/platform-node"
import { HttpClient, HttpClientRequest, HttpClientResponse, HttpRouter, HttpServer } from "effect/http"
import * as Socket from "effect/socket/Socket"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { Database } from "@coderrupee/core/database/database"
import { runRawFrames } from "@coderrupee/core/util/socket-run"
import { Session } from "@/session/session"
import { HttpApiApp } from "../../src/server/routes/instance/httpapi/server"
import { resetDatabase } from "../fixture/db"
import { disposeAllInstances, TestInstance } from "../fixture/fixture"
import { pollWithTimeout, testEffect } from "../lib/effect"
import { httpApiLayer, requestInDirectory } from "./httpapi-layer"

const testStateLayer = Layer.effectDiscard(
  Effect.gen(function* () {
    yield* Effect.promise(() => resetDatabase())
    yield* Effect.addFinalizer(() => Effect.promise(() => resetDatabase()))
  }),
)

const servedRoutes: Layer.Layer<never, EffectConfig.ConfigError, HttpServer.HttpServer> = HttpRouter.serve(
  HttpApiApp.routes,
  { disableListenLog: true, disableLogger: true },
)

const it = testEffect(Layer.mergeAll(LayerNode.compile(LayerNode.group([Session.node, Database.node])), httpApiLayer))

const effectIt = testEffect(
  Layer.mergeAll(
    testStateLayer,
    LayerNode.compile(LayerNode.group([Session.node, Database.node])),
    Socket.layerWebSocketConstructorGlobal,
    servedRoutes.pipe(
      Layer.provide(Socket.layerWebSocketConstructorGlobal),
      Layer.provideMerge(NodeHttpServer.layerTest),
      Layer.provideMerge(NodeServices.layer),
    ),
  ),
)

const directoryHeader = (dir: string) => HttpClientRequest.setHeader("x-coderrupee-directory", dir)

function json<T>(response: HttpClientResponse.HttpClientResponse) {
  return response.json.pipe(Effect.map((value) => value as T))
}

const serverUrl = () => HttpServer.HttpServer.use((server) => Effect.succeed(HttpServer.formatAddress(server.address)))

afterEach(async () => {
  await disposeAllInstances()
  await resetDatabase()
})

const terminalCommand = (marker: string) => ({
  command: process.execPath,
  args: ["-e", `console.log(${JSON.stringify(marker)}); setInterval(() => {}, 1000)`],
})

describe("persistent terminal HttpApi parity", () => {
  it.instance(
    "issues connect tickets, reports no handoff, and returns replay checkpoints",
    () =>
      Effect.gen(function* () {
        const tmp = yield* TestInstance
        const directory = tmp.directory
        const session = yield* Session.use.create({ title: "persistent parity" })
        const sessionID = session.id
        const marker = "persistent-pty-ready"
        const created = yield* requestInDirectory(`/api/experimental/session/${sessionID}/terminal`, directory, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...terminalCommand(marker), cwd: directory, title: "parity", env: {}, size: { cols: 40, rows: 4 } }),
        })
        expect(created.status).toBe(200)
        const terminal = ((yield* json<{ data: { id: string } }>(created)) as { data: { id: string } }).data

        yield* Effect.gen(function* () {
          const forbidden = yield* requestInDirectory(
            `/api/experimental/persistent-pty/${terminal.id}/connect-token`,
            directory,
            { method: "POST" },
          )
          expect(forbidden.status).toBe(403)

          const token = yield* requestInDirectory(
            `/api/experimental/persistent-pty/${terminal.id}/connect-token`,
            directory,
            { method: "POST", headers: { "x-opencode-ticket": "1" } },
          )
          expect(token.status).toBe(200)
          const ticket = (yield* json<{ data: { ticket: string } }>(token)).data.ticket
          expect(ticket).toBeTruthy()

          const missing = yield* requestInDirectory(
            "/api/experimental/persistent-pty/pty_missing/connect-token",
            directory,
            { method: "POST", headers: { "x-opencode-ticket": "1" } },
          )
          expect(missing.status).toBe(404)

          const handoff = yield* requestInDirectory("/api/experimental/persistent-pty/handoff", directory, {
            method: "POST",
          })
          expect(handoff.status).toBe(200)
          expect(yield* json(handoff)).toEqual({ handoff: null })

          const snapshot = yield* pollWithTimeout(
            requestInDirectory(`/api/experimental/persistent-pty/${terminal.id}/snapshot`, directory).pipe(
              Effect.flatMap((response) =>
                response.status !== 200
                  ? Effect.succeed(undefined)
                  : response.json.pipe(
                      Effect.map((value) => {
                        const data = (value as { data: { text: string; checkpoint: string; cursor: { x: number; y: number } } }).data
                        return data.text.includes(marker) ? data : undefined
                      }),
                    ),
              ),
            ),
            "persistent terminal snapshot never contained output",
            "15 seconds",
          )
          expect(typeof snapshot.checkpoint).toBe("string")
          expect(Buffer.from(snapshot.checkpoint, "base64").toString("utf8")).toContain(marker)
          expect(snapshot.cursor.x).toBeGreaterThanOrEqual(0)
          expect(snapshot.cursor.y).toBeGreaterThanOrEqual(0)

          const read = yield* requestInDirectory(
            `/api/experimental/session/${sessionID}/terminal/read?lines=4`,
            directory,
          )
          expect(read.status).toBe(200)
          const screen = (yield* json<{
            data: { screen: { text: string; cols: number; rows: number; cursor: { x: number; y: number } } }
          }>(read)).data.screen
          expect(screen.text).toContain(marker)
          expect(screen.cols).toBe(40)
          expect(screen.rows).toBe(4)
          expect(screen.cursor.y).toBeGreaterThanOrEqual(0)
        }).pipe(
          Effect.ensuring(
            requestInDirectory(`/api/experimental/persistent-pty/${terminal.id}`, directory, { method: "DELETE" }).pipe(
              Effect.ignore,
            ),
          ),
        )
      }),
    30_000,
  )

  effectIt.instance(
    "streams the persistent terminal websocket protocol with a connect ticket",
    () =>
      Effect.gen(function* () {
        const dir = yield* TestInstance
        const directory = dir.directory
        const session = yield* Session.use.create({ title: "persistent websocket" })
        const sessionID = session.id

        const marker = "persistent-ws-ready"
        const created = yield* HttpClientRequest.post(`/api/experimental/session/${sessionID}/terminal`).pipe(
          directoryHeader(directory),
          HttpClientRequest.bodyJson({
            ...terminalCommand(marker),
            cwd: directory,
            title: "websocket",
            env: {},
            size: { cols: 40, rows: 4 },
          }),
          Effect.flatMap(HttpClient.execute),
        )
        expect(created.status).toBe(200)
        const terminal = ((yield* created.json) as { data: { id: string } }).data

        const tokenRequest = HttpClientRequest.post(
          `/api/experimental/persistent-pty/${terminal.id}/connect-token`,
        ).pipe(directoryHeader(directory), HttpClientRequest.setHeader("x-opencode-ticket", "1"))
        const tokenResponse = yield* HttpClient.execute(tokenRequest)
        expect(tokenResponse.status).toBe(200)
        const ticket = ((yield* tokenResponse.json) as { data: { ticket: string } }).data.ticket

        const socket = yield* Socket.makeWebSocket(
          `${(yield* serverUrl()).replace(/^http/, "ws")}/api/experimental/persistent-pty/${terminal.id}/connect?ticket=${encodeURIComponent(ticket)}&cursor=0&attachment_id=att-ws&takeover=true&input_protocol=1&location[directory]=${encodeURIComponent(directory)}`,
        )
        const messages = yield* Queue.unbounded<string | Uint8Array>()
        yield* runRawFrames(socket, (message) => Queue.offer(messages, message)).pipe(
          Effect.catch(() => Effect.void),
          Effect.forkScoped,
        )
        const write = (yield* socket.writer).write

        const nextMessage = (type: string, seen = ""): Effect.Effect<Record<string, unknown>, unknown> =>
          Effect.gen(function* () {
            const frame = yield* Queue.take(messages).pipe(Effect.timeout("10 seconds"))
            if (typeof frame !== "string") return yield* nextMessage(type, seen)
            const parsed = JSON.parse(seen + frame) as Record<string, unknown>
            if (parsed.type !== type) return yield* nextMessage(type, seen)
            return parsed
          })

        const attached = yield* nextMessage("attached")
        expect(attached).toMatchObject({
          type: "attached",
          inputProtocol: 1,
          role: "controller",
          info: { id: terminal.id },
        })
        yield* nextMessage("replay_complete")

        const control = new Uint8Array(5)
        control[0] = 0
        const view = new DataView(control.buffer)
        view.setUint16(1, 60)
        view.setUint16(3, 20)
        yield* write(control)
        const resized = yield* nextMessage("resized")
        expect(resized).toMatchObject({ type: "resized", cols: 60, rows: 20 })
        expect(typeof resized.checkpoint).toBe("string")

        yield* write(new Socket.CloseEvent(1000, "done")).pipe(Effect.catch(() => Effect.void))
        yield* HttpClientRequest.delete(`/api/experimental/persistent-pty/${terminal.id}`).pipe(
          directoryHeader(directory),
          HttpClient.execute,
        )
      }),
    30_000,
  )
})
