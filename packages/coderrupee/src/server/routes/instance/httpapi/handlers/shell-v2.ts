import { ShellService } from "@/shell/service"
import { Location } from "@coderrupee/core/location"
import { ShellNotFoundError } from "@coderrupee/protocol/errors"
import { response } from "@coderrupee/server/location"
import { Effect } from "effect"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import { ServerApi as Api } from "../api"

const notFound = (id: string) => new ShellNotFoundError({ id, message: `Shell not found: ${id}` })

// The shell service keeps process state per directory, so each request runs against its location.
export const shellV2Handlers = HttpApiBuilder.group(Api, "server.shell", (handlers) =>
  Effect.gen(function* () {
    const shells = yield* ShellService.Service

    return handlers
      .handle("shell.list", () =>
        Effect.gen(function* () {
          const location = yield* Location.Service
          return yield* response(shells.list(location.directory))
        }),
      )
      .handle("shell.create", (ctx) =>
        Effect.gen(function* () {
          const location = yield* Location.Service
          return yield* response(shells.create(location.directory, ctx.payload).pipe(Effect.orDie))
        }),
      )
      .handle("shell.get", (ctx) =>
        Effect.gen(function* () {
          const location = yield* Location.Service
          return yield* response(
            shells.get(location.directory, ctx.params.id).pipe(Effect.mapError((error) => notFound(error.id))),
          )
        }),
      )
      .handle("shell.output", (ctx) =>
        Effect.gen(function* () {
          const location = yield* Location.Service
          return yield* response(
            shells
              .output(location.directory, ctx.params.id, { cursor: ctx.query.cursor, limit: ctx.query.limit })
              .pipe(Effect.mapError((error) => notFound(error.id))),
          )
        }),
      )
      .handle("shell.remove", (ctx) =>
        Effect.gen(function* () {
          const location = yield* Location.Service
          yield* shells.remove(location.directory, ctx.params.id).pipe(Effect.mapError((error) => notFound(error.id)))
          return HttpApiSchema.NoContent.make()
        }),
      )
  }),
)
