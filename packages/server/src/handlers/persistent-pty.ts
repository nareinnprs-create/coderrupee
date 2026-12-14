import { PersistentPty } from "@coderrupee/core/persistent-pty"
import { Location } from "@coderrupee/core/location"
import { InvalidRequestError, ServiceUnavailableError } from "@coderrupee/protocol/errors"
import { Effect } from "effect"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import { Api } from "../api"

const notFound = (error: { ptyID: string }) =>
  Effect.fail(new InvalidRequestError({ message: `Terminal not found: ${error.ptyID}` }))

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

    return handlers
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
      .handle("persistentPty.connectToken", () =>
        Effect.fail(
          new ServiceUnavailableError({
            message: "The v2 terminal websocket does not use connect tokens",
            service: "persistentPty.connectToken",
          }),
        ),
      )
      .handle("persistentPty.shutdown", () => Effect.succeed(HttpApiSchema.NoContent.make()))
      .handle("persistentPty.handoff", () =>
        Effect.fail(
          new ServiceUnavailableError({
            message: "Terminal handoff is not available",
            service: "persistentPty.handoff",
          }),
        ),
      )
  }),
)
