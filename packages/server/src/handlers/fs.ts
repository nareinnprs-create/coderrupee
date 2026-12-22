import { FileSystem } from "@coderrupee/core/filesystem"
import { Watcher } from "@coderrupee/core/filesystem/watcher"
import { RelativePath } from "@coderrupee/core/schema"
import { InvalidRequestError } from "@coderrupee/protocol/errors"
import { Effect } from "effect"
import { HttpServerResponse } from "effect/http"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import { Api } from "../api"
import { response } from "../location"

export const FileSystemHandler = HttpApiBuilder.group(Api, "server.fs", (handlers) =>
  Effect.gen(function* () {
    return handlers
      .handleRaw("fs.read", (ctx) =>
        Effect.gen(function* () {
          const file = yield* (yield* FileSystem.Service).read({
            path: RelativePath.make(
              decodeURIComponent(new URL(ctx.request.url, "http://localhost").pathname.slice(13)),
            ),
          })
          return HttpServerResponse.uint8Array(file.content, { contentType: file.mime })
        }),
      )
      .handle("fs.list", (ctx) =>
        response(
          Effect.gen(function* () {
            const fs = yield* FileSystem.Service
            return yield* fs.list(ctx.query)
          }),
        ),
      )
      .handle("fs.find", (ctx) =>
        response(
          Effect.gen(function* () {
            const fs = yield* FileSystem.Service
            return yield* fs.find(ctx.query)
          }),
        ),
      )
      .handle("fs.write", (ctx) =>
        response(
          Effect.gen(function* () {
            const fs = yield* FileSystem.Service
            return yield* fs.write({ path: ctx.payload.path, content: ctx.payload.content }).pipe(
              Effect.catchTag("FileSystem.WriteError", (error) =>
                Effect.fail(new InvalidRequestError({ message: error.message, field: "path" })),
              ),
            )
          }),
        ),
      )
      .handle("fs.watch", (ctx) =>
        Effect.gen(function* () {
          const watcher = yield* Watcher.Service
          yield* watcher.watch({ path: ctx.payload.path }).pipe(
            Effect.catchTag("Watcher.WatchError", (error) =>
              Effect.fail(new InvalidRequestError({ message: error.message, field: "path" })),
            ),
          )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle("fs.unwatch", (ctx) =>
        Effect.gen(function* () {
          const watcher = yield* Watcher.Service
          yield* watcher.unwatch({ path: ctx.payload.path })
          return HttpApiSchema.NoContent.make()
        }),
      )
  }),
)
