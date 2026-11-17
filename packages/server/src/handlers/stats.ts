import { SessionStats } from "@coderrupee/core/session/stats"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/unstable/httpapi"
import { Api } from "../api"
import { InvalidRequestError } from "@coderrupee/protocol/errors"

export const StatsHandler = HttpApiBuilder.group(Api, "server.stats", (handlers) =>
  Effect.gen(function* () {
    const stats = yield* SessionStats.Service

    return handlers.handle("session.stats", (ctx) =>
      Effect.gen(function* () {
        return {
          data: yield* stats
            .get({
              from: ctx.query.from,
              to: ctx.query.to,
              projectID: ctx.query.project,
              timezone: ctx.query.timezone,
              tools: ctx.query.tools,
            })
            .pipe(
              Effect.catchTag("SessionStats.InvalidRangeError", (error) =>
                Effect.fail(
                  new InvalidRequestError({
                    message: `Invalid stats range: from ${error.from} is not before to ${error.to}`,
                    field: "from",
                  }),
                ),
              ),
            ),
        }
      }),
    )
  }),
)
