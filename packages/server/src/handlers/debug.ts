import { Crash } from "@coderrupee/core/crash"
import { Global } from "@coderrupee/core/global"
import { HeapSnapshot } from "@coderrupee/core/util/heap-snapshot"
import { UnknownError } from "@coderrupee/protocol/errors"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "../api"

export const DebugHandler = HttpApiBuilder.group(Api, "server.debug", (handlers) =>
  handlers
    .handle("crashes.list", Effect.fn("server.debug.crashes")(function* () {
      return Crash.list()
    }))
    .handle(
    "debug.heapDump",
    Effect.fn("server.debug.heapDump")(function* () {
      return yield* HeapSnapshot.write(Global.Path.log).pipe(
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
    }),
  ),
)
