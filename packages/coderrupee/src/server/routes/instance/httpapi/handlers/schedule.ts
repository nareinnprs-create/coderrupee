import { Schedule as ScheduleSchema } from "@coderrupee/schema/schedule"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { InstanceHttpApi } from "../api"
import { InvalidRequestError, ScheduleNotFoundError } from "../errors"
import { Schedule } from "@/session/schedule"
import type { ScheduleWhenInput } from "../groups/schedule"

export const scheduleHandlers = HttpApiBuilder.group(InstanceHttpApi, "schedule", (handlers) =>
  Effect.gen(function* () {
    const svc = yield* Schedule.Service

    const notFound = (error: Schedule.NotFoundError) =>
      Effect.fail(
        new ScheduleNotFoundError({ scheduleID: String(error.scheduleID), message: `Schedule not found: ${error.scheduleID}` }),
      )

    const invalid = (error: Schedule.InvalidError | Schedule.DisabledError) =>
      Effect.fail(new InvalidRequestError({ message: error.message, field: "schedule" }))

    const toWhen = (input: typeof ScheduleWhenInput.Type): ScheduleSchema.When | undefined => {
      if (input.in !== undefined) return { type: "in", in: input.in, tz: input.tz }
      if (input.at !== undefined) return { type: "at", at: input.at, tz: input.tz }
      if (input.every !== undefined) return { type: "every", every: input.every, tz: input.tz }
      if (input.cron !== undefined) return { type: "cron", cron: input.cron, tz: input.tz }
      return undefined
    }

    return handlers
      .handle("schedule.list", (ctx) => svc.list({ sessionID: ctx.query.sessionID }))
      .handle("schedule.create", (ctx) => {
        const when = toWhen(ctx.payload.when)
        if (!when) return Effect.fail(new InvalidRequestError({ message: "when requires exactly one of in, at, every, cron", field: "when" }))
        return svc
          .create({
            sessionID: ctx.payload.sessionID,
            name: ctx.payload.name,
            when,
            ends: ctx.payload.ends,
            action: {
              type: "prompt",
              prompt: ctx.payload.prompt,
              ...(ctx.payload.agent === undefined ? {} : { agent: ctx.payload.agent }),
              ...(ctx.payload.session === undefined ? {} : { session: ctx.payload.session }),
            },
          })
          .pipe(
            Effect.catchTag("Schedule.InvalidError", invalid),
            Effect.catchTag("Schedule.DisabledError", invalid),
          )
      })
      .handle("schedule.pause", (ctx) =>
        svc.pause(ctx.params.scheduleID).pipe(Effect.catchTag("Schedule.NotFoundError", notFound)),
      )
      .handle("schedule.resume", (ctx) =>
        svc.resume(ctx.params.scheduleID).pipe(Effect.catchTag("Schedule.NotFoundError", notFound)),
      )
      .handle("schedule.remove", (ctx) =>
        svc.remove(ctx.params.scheduleID).pipe(
          Effect.as(true),
          Effect.catchTag("Schedule.NotFoundError", notFound),
        ),
      )
  }),
)
