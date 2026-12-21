import { PersistentPty } from "@coderrupee/core/persistent-pty"
import { Location } from "@coderrupee/core/location"
import { Database } from "@coderrupee/core/database/database"
import { SessionMedia } from "@coderrupee/core/session/media"
import { runRawFrames } from "@coderrupee/core/util/socket-run"
import { FileNotFoundError, ForbiddenError, InvalidRequestError, PtyNotFoundError } from "@coderrupee/protocol/errors"
import { PtyTicket } from "@coderrupee/core/pty/ticket"
import { PERSISTENT_PTY_CONNECT_TOKEN_HEADER } from "@coderrupee/protocol/groups/persistent-pty"
import { PTY_CONNECT_TICKET_QUERY } from "@coderrupee/protocol/groups/pty"
import { Effect, Queue } from "effect"
import { HttpServerRequest, HttpServerResponse } from "effect/http"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import * as Socket from "effect/socket/Socket"
import { Api } from "../api"
import { CorsConfig, isAllowedRequestOrigin } from "../cors"

const INLINE_IMAGE_MIMES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"])
const CACHE_CONTROL = "private, max-age=31536000, immutable"
const CONTENT_SECURITY_POLICY = "default-src 'none'; sandbox"

const notFound = (error: { ptyID: string }) =>
  Effect.fail(new InvalidRequestError({ message: `Terminal not found: ${error.ptyID}` }))

function matchesIfNoneMatch(ifNoneMatch: string | undefined, etag: string) {
  if (ifNoneMatch === undefined) return false
  return ifNoneMatch.split(",").some((tag) => {
    const trimmed = tag.trim()
    return trimmed === "*" || trimmed.replace(/^w\//i, "") === etag
  })
}

export const PersistentPtySessionHandler = HttpApiBuilder.group(
  Api,
  "server.persistentPty.session",
  (handlers) =>
    Effect.gen(function* () {
      const pty = yield* PersistentPty.Service
      const ref = (location: Location.Info) =>
        Location.Ref.make({ directory: location.directory, workspaceID: location.workspaceID })

      return handlers
        .handle(
          "persistentPty.list",
          Effect.fn(function* (ctx) {
            const location = yield* Location.Service
            return { data: yield* pty.list({ sessionID: ctx.params.sessionID, location: ref(location) }) }
          }),
        )
        .handle(
          "persistentPty.create",
          Effect.fn(function* (ctx) {
            const location = yield* Location.Service
            return {
              data: yield* pty.create({
                sessionID: ctx.params.sessionID,
                location: ref(location),
                command: ctx.payload.command,
                args: ctx.payload.args,
                cwd: ctx.payload.cwd,
                title: ctx.payload.title,
                env: ctx.payload.env,
                size: ctx.payload.size,
              }),
            }
          }),
        )
        .handle(
          "persistentPty.read",
          Effect.fn(function* (ctx) {
            const location = yield* Location.Service
            return {
              data: yield* pty.read({ sessionID: ctx.params.sessionID, location: ref(location), lines: ctx.query.lines }),
            }
          }),
        )
    }),
)

export const PersistentPtyHandler = HttpApiBuilder.group(Api, "server.persistentPty", (handlers) =>
  Effect.gen(function* () {
    const pty = yield* PersistentPty.Service
    const database = yield* Database.Service
    const tickets = yield* PtyTicket.Service
    const cors = yield* CorsConfig

    const mediaGet = Effect.fn("PersistentPtyHandler.mediaGet")(function* (ctx: {
      params: { hash: string }
      request: HttpServerRequest.HttpServerRequest
    }) {
      const blob = yield* SessionMedia.read(database.db, ctx.params.hash)
      if (!blob)
        return yield* new FileNotFoundError({
          path: `/api/experimental/media/${ctx.params.hash}`,
          message: `Media blob not found: ${ctx.params.hash}`,
        })
      const etag = `"${ctx.params.hash}"`
      const headers = {
        "cache-control": CACHE_CONTROL,
        etag,
        "content-security-policy": CONTENT_SECURITY_POLICY,
        "x-content-type-options": "nosniff",
      }
      if (matchesIfNoneMatch(ctx.request.headers["if-none-match"], etag))
        return HttpServerResponse.empty({ status: 304, headers })
      const inline = INLINE_IMAGE_MIMES.has(blob.mime)
      return HttpServerResponse.uint8Array(blob.data, {
        status: 200,
        contentType: inline ? blob.mime : "application/octet-stream",
        headers: inline ? headers : { ...headers, "content-disposition": "attachment" },
      })
    })

    return handlers
      .handleRaw("media.blob", (ctx) => mediaGet(ctx))
      .handle(
        "persistentPty.get",
        Effect.fn(function* (ctx) {
          return { data: yield* pty.get(ctx.params.ptyID).pipe(Effect.catchTag("PersistentPty.NotFoundError", notFound)) }
        }),
      )
      .handle(
        "persistentPty.update",
        Effect.fn(function* (ctx) {
          return {
            data: yield* pty
              .update(ctx.params.ptyID, ctx.payload)
              .pipe(Effect.catchTag("PersistentPty.NotFoundError", notFound)),
          }
        }),
      )
      .handle(
        "persistentPty.remove",
        Effect.fn(function* (ctx) {
          yield* pty.remove(ctx.params.ptyID).pipe(Effect.catchTag("PersistentPty.NotFoundError", notFound))
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "persistentPty.snapshot",
        Effect.fn(function* (ctx) {
          return {
            data: yield* pty
              .snapshot(ctx.params.ptyID)
              .pipe(Effect.catchTag("PersistentPty.NotFoundError", notFound)),
          }
        }),
      )
      .handle(
        "persistentPty.connectToken",
        Effect.fn(function* (ctx) {
          const request = yield* HttpServerRequest.HttpServerRequest
          const header =
            request.headers[PERSISTENT_PTY_CONNECT_TOKEN_HEADER] ?? request.headers["x-coderrupee-ticket"]
          if (header !== "1" || !isAllowedRequestOrigin(request.headers.origin, request.headers.host, cors))
            return yield* new ForbiddenError({ message: "Invalid persistent PTY connect token request" })
          yield* pty.get(ctx.params.ptyID).pipe(
            Effect.catchTag("PersistentPty.NotFoundError", (error) =>
              Effect.fail(
                new PtyNotFoundError({
                  ptyID: error.ptyID,
                  message: `PTY session not found: ${error.ptyID}`,
                }),
              ),
            ),
          )
          return { data: yield* tickets.issue({ ptyID: ctx.params.ptyID }) }
        }),
      )
      .handleRaw(
        "persistentPty.connect",
        Effect.fn("PersistentPtyHandler.connect")(function* (ctx) {
          if (!isAllowedRequestOrigin(ctx.request.headers.origin, ctx.request.headers.host, cors))
            return HttpServerResponse.empty({ status: 403 })

          const url = new URL(ctx.request.url, "http://localhost")
          const ticket = url.searchParams.get(PTY_CONNECT_TICKET_QUERY)
          if (ticket && !(yield* tickets.consume({ ticket, ptyID: ctx.params.ptyID })))
            return HttpServerResponse.empty({ status: 403 })

          const cursor = Number(url.searchParams.get("cursor") ?? "0")
          if (!Number.isSafeInteger(cursor) || cursor < 0) return HttpServerResponse.empty({ status: 400 })
          const role = url.searchParams.get("role") === "observer" ? "observer" : "controller"
          const framedInput = url.searchParams.get("input_protocol") === "1"
          const attachmentID = url.searchParams.get("attachment_id") ?? crypto.randomUUID()

          const socket = yield* Effect.orDie(ctx.request.upgrade)
          const write = (yield* socket.writer).write
          const closeAccepted = (event: Socket.CloseEvent) =>
            runRawFrames(socket, () => Effect.void, { onOpen: write(event).pipe(Effect.catch(() => Effect.void)) }).pipe(
              Effect.timeout("1 second"),
              Effect.catch(() => Effect.void),
            )
          const outbox = yield* Queue.unbounded<string | Uint8Array | Socket.CloseEvent>()
          const attachment = yield* pty
            .attach(ctx.params.ptyID, {
              cursor,
              attachmentID,
              role,
              takeover: url.searchParams.get("takeover") === "true",
              onEvent: (event) => {
                if (event.type === "output") Queue.offerUnsafe(outbox, event.data)
                else if (event.type === "resized")
                  Queue.offerUnsafe(
                    outbox,
                    JSON.stringify({ ...event, checkpoint: Buffer.from(event.checkpoint).toString("base64") }),
                  )
                else if (event.type === "exited") {
                  Queue.offerUnsafe(outbox, JSON.stringify(event))
                  Queue.offerUnsafe(outbox, new Socket.CloseEvent(1000))
                } else Queue.offerUnsafe(outbox, JSON.stringify(event))
              },
            })
            .pipe(
              Effect.catchTags({
                "PersistentPty.NotFoundError": () =>
                  closeAccepted(new Socket.CloseEvent(4404, "terminal unavailable")).pipe(Effect.as(undefined)),
                "Pty.ExitedError": () =>
                  closeAccepted(new Socket.CloseEvent(4404, "terminal exited")).pipe(Effect.as(undefined)),
              }),
            )
          if (!attachment) return HttpServerResponse.empty()

          Queue.offerUnsafe(
            outbox,
            JSON.stringify({
              type: "attached",
              attachmentID,
              inputProtocol: framedInput ? 1 : 0,
              info: attachment.info,
              role: attachment.role,
            }),
          )
          if (attachment.replay.byteLength > 0) Queue.offerUnsafe(outbox, attachment.replay)
          Queue.offerUnsafe(outbox, JSON.stringify({ type: "replay_complete", endOffset: attachment.endOffset }))
          attachment.activate()

          const drain = Effect.gen(function* () {
            while (true) {
              const item = yield* Queue.take(outbox)
              yield* write(item)
              if (item instanceof Socket.CloseEvent) return
            }
          })

          yield* Effect.race(
            drain,
            runRawFrames(socket, (message) => {
              if (!framedInput) {
                const data = typeof message === "string" ? Buffer.from(message) : message
                return attachment.input(attachment.info.size.cols, attachment.info.size.rows, data)
              }
              if (typeof message === "string") return Effect.void
              const data = message
              if (data.byteLength < 5) return Effect.void
              const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
              const type = data[0]
              const cols = view.getUint16(1)
              const rows = view.getUint16(3)
              if ((type !== 0 && type !== 1) || cols === 0 || rows === 0) return Effect.void
              if (type === 0) return attachment.control(cols, rows)
              return attachment.input(cols, rows, data.subarray(5))
            }),
          ).pipe(
            Effect.catch(() => Effect.void),
            Effect.ensuring(Effect.sync(() => attachment.detach())),
            Effect.orDie,
          )
          return HttpServerResponse.empty()
        }),
      )
      .handle("persistentPty.shutdown", () =>
        Effect.gen(function* () {
          yield* pty.shutdown()
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "persistentPty.handoff",
        Effect.fn(function* () {
          return { handoff: yield* pty.handoff() }
        }),
      )
  }),
)

