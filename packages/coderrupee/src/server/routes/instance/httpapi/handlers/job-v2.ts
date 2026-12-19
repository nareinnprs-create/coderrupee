import { BackgroundJob } from "@/background/job"
import { Job } from "@coderrupee/core/job"
import { SessionV2 } from "@coderrupee/core/session"
import { SessionNotFoundError } from "@coderrupee/protocol/errors"
import { Effect, Option } from "effect"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import { ServerApi as Api } from "../api"

const missingSession = (sessionID: string) =>
  new SessionNotFoundError({ sessionID, message: `Session not found: ${sessionID}` })

export const jobV2Handlers = HttpApiBuilder.group(Api, "server.job", (handlers) =>
  Effect.gen(function* () {
    const background = yield* BackgroundJob.Service
    const sessions = yield* SessionV2.Service
    const lookup = {
      get: (sessionID: string) =>
        sessions.get(SessionV2.ID.make(sessionID)).pipe(Effect.option, Effect.map(Option.getOrUndefined)),
    }

    return handlers
      .handle(
        "job.list",
        Effect.fn("JobHandler.list")(function* (ctx) {
          if (ctx.query.sessionID !== undefined)
            yield* sessions
              .get(ctx.query.sessionID)
              .pipe(Effect.catchTag("Session.NotFoundError", (error) => Effect.fail(missingSession(error.sessionID))))
          return { data: yield* Job.list(background, lookup, ctx.query) }
        }),
      )
      .handle(
        "job.cancel",
        Effect.fn("JobHandler.cancel")(function* (ctx) {
          yield* Job.cancel(background, ctx.params.id)
          return HttpApiSchema.NoContent.make()
        }),
      )
  }),
)
