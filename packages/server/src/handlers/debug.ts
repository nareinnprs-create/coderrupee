import { Crash } from "@coderrupee/core/crash"
import { Global } from "@coderrupee/core/global"
import { LocationServiceMap } from "@coderrupee/core/location-service-map"
import { HeapSnapshot } from "@coderrupee/core/util/heap-snapshot"
import { InvalidRequestError, UnknownError } from "@coderrupee/protocol/errors"
import { Effect, RcMap } from "effect"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import path from "node:path"
import { Api } from "../api"

export const DebugHandler = HttpApiBuilder.group(Api, "server.debug", (handlers) =>
  handlers
    .handle("crashes.list", Effect.fn("server.debug.crashes")(function* () {
      return Crash.list()
    }))
    .handle(
      "debug.locationList",
      Effect.fn("server.debug.location.list")(function* () {
        const locations = yield* LocationServiceMap.Service
        const keys = Array.from(yield* RcMap.keys(locations.rcMap).pipe(Effect.orDie))
        return keys.map((ref) => ({
          directory: ref.directory,
          ...(ref.workspaceID === undefined ? {} : { workspaceID: ref.workspaceID }),
        }))
      }),
    )
    .handle(
      "debug.locationDelete",
      Effect.fn("server.debug.location.delete")(function* (ctx) {
        const locations = yield* LocationServiceMap.Service
        const directory = ctx.query.location?.directory
        const keys = Array.from(yield* RcMap.keys(locations.rcMap).pipe(Effect.orDie))
        const targets = directory ? keys.filter((ref) => ref.directory === directory) : keys
        yield* Effect.forEach(targets, (ref) => locations.invalidate(ref).pipe(Effect.orDie), { discard: true })
        return HttpApiSchema.NoContent.make()
      }),
    )
    .handle(
      "debug.locationEvict",
      Effect.fn("server.debug.location.evict")(function* (ctx) {
        const locations = yield* LocationServiceMap.Service
        const keys = Array.from(yield* RcMap.keys(locations.rcMap).pipe(Effect.orDie))
        const target = keys.find(
          (ref) =>
            ref.directory === ctx.payload.directory &&
            (ctx.payload.workspaceID === undefined || ref.workspaceID === ctx.payload.workspaceID),
        )
        if (!target) return { evicted: false }
        yield* locations.invalidate(target).pipe(Effect.orDie)
        return { evicted: true }
      }),
    )
    .handle(
      "debug.heapDump",
      Effect.fn("server.debug.heapDump")(function* (ctx) {
        const directory = ctx.query.directory
        if (directory !== undefined && !path.isAbsolute(directory)) {
          return yield* new InvalidRequestError({
            message: "directory must be an absolute server-local path",
            kind: "invalid_directory",
            field: "directory",
          })
        }
        const usage = process.memoryUsage()
        const memory = {
          rss: usage.rss,
          heapTotal: usage.heapTotal,
          heapUsed: usage.heapUsed,
          external: usage.external,
          arrayBuffers: usage.arrayBuffers,
        }
        const snapshot = yield* HeapSnapshot.write(directory ?? Global.Path.log).pipe(
          Effect.catch((cause) => {
            const ref = `err_${crypto.randomUUID().slice(0, 8)}`
            return Effect.logError("failed to write heap snapshot", { cause }).pipe(
              Effect.annotateLogs({ ref }),
              Effect.andThen(
                Effect.fail(
                  new UnknownError({ message: "Failed to write heap snapshot. Check server logs for details.", ref }),
                ),
              ),
            )
          }),
        )
        return { ...snapshot, memory }
      }),
    ),
)
