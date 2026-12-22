import { Automation } from "@coderrupee/schema/automation"
import { Schedule as ScheduleSchema } from "@coderrupee/schema/schedule"
import { SessionID } from "@coderrupee/schema/session-id"
import { Location } from "@coderrupee/core/location"
import { Effect } from "effect"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import { InvalidRequestError, ResourceNotFoundError } from "@coderrupee/protocol/errors"
import { Schedule } from "@/session/schedule"
import { InstanceStore } from "@/project/instance-store"
import { ServerApi as Api } from "../api"

const toWhen = (trigger: Automation.Trigger): ScheduleSchema.When => {
  switch (trigger.type) {
    case "cron":
      return { type: "cron", cron: trigger.cron, tz: trigger.tz }
    case "every":
      return { type: "every", every: trigger.every, tz: trigger.tz }
    case "at":
      return { type: "at", at: trigger.at, tz: trigger.tz }
    case "event":
      return { type: "event", server: trigger.server, event: trigger.event, args: trigger.args }
  }
}

const toTrigger = (when: ScheduleSchema.When): Automation.Trigger => {
  switch (when.type) {
    case "cron":
      return { type: "cron", cron: when.cron, ...(when.tz === undefined ? {} : { tz: when.tz }) }
    case "every":
      return { type: "every", every: when.every, ...(when.tz === undefined ? {} : { tz: when.tz }) }
    case "at":
      return { type: "at", at: when.at, ...(when.tz === undefined ? {} : { tz: when.tz }) }
    case "event":
      return {
        type: "event",
        server: when.server,
        event: when.event,
        ...(when.args === undefined ? {} : { args: when.args }),
      }
    case "in":
      return { type: "every", every: when.in, ...(when.tz === undefined ? {} : { tz: when.tz }) }
  }
}

const toAction = (action: ScheduleSchema.Action): Automation.Action => {
  switch (action.type) {
    case "prompt":
      return {
        type: "prompt",
        prompt: action.prompt,
        ...(action.agent === undefined ? {} : { agent: action.agent }),
        ...(action.session === undefined ? {} : { session: action.session }),
        ...(action.session !== undefined
          ? { to: { session: action.session } }
          : action.agent !== undefined
            ? { to: { subagent: action.agent } }
            : {}),
      }
    case "shell":
      return { type: "shell", command: action.command, ...(action.timeout === undefined ? {} : { timeout: action.timeout }) }
    case "code":
      return { type: "code", code: action.code, ...(action.timeout === undefined ? {} : { timeout: action.timeout }) }
  }
}

const toAutomation = (info: ScheduleSchema.Info): Automation.Info => ({
  id: info.id,
  ...(info.sessionID === undefined ? {} : { sessionID: info.sessionID }),
  ...(info.name === undefined ? {} : { name: info.name }),
  trigger: toTrigger(info.when),
  tz: info.tz,
  action: toAction(info.action),
  status: info.status,
  ...(info.nextDueAt === undefined ? {} : { nextDueAt: info.nextDueAt }),
  ...(info.expires === undefined ? {} : { expires: info.expires }),
  ...(info.timeout === undefined ? {} : { timeout: info.timeout }),
  runCount: info.runCount,
  running: info.running ?? false,
  ...(info.lastOutcome === undefined
    ? {}
    : { lastOutcome: info.lastOutcome === "checked" ? ("skipped" as const) : (info.lastOutcome as Automation.Outcome) }),
  ...(info.lastFiredAt === undefined ? {} : { lastFiredAt: info.lastFiredAt }),
  ...(info.lastFiredAt === undefined ? {} : { lastRunAt: info.lastFiredAt }),
  ...(info.lastOutput === undefined ? {} : { lastOutput: info.lastOutput }),
  ...(info.lastOutput === undefined ? {} : { state: info.lastOutput }),
  ...(info.audit === undefined
    ? {}
    : {
        audit: info.audit.map((entry) => ({
          at: entry.at,
          outcome: entry.outcome,
          action: entry.action,
          ...(entry.detail === undefined ? {} : { detail: entry.detail }),
        })),
      }),
  time: info.time,
})

const notFound = (error: { scheduleID: string }) =>
  Effect.fail(
    new ResourceNotFoundError({
      resource: "automation",
      id: error.scheduleID,
      message: `Automation not found: ${error.scheduleID}`,
    }),
  )

const invalid = (error: { message: string }) =>
  Effect.fail(new InvalidRequestError({ message: error.message, field: "automation" }))

export const automationHandlers = HttpApiBuilder.group(Api, "server.automation", (handlers) =>
  Effect.gen(function* () {
    const svc = yield* Schedule.Service
    const instances = yield* InstanceStore.Service
    const at = <A, E>(effect: Effect.Effect<A, E, never>) =>
      Effect.gen(function* () {
        const location = yield* Location.Service
        return yield* instances.provide({ directory: location.directory }, effect)
      })

    const list = (sessionID?: string) =>
      at(
        svc
          .list({ ...(sessionID === undefined ? {} : { sessionID: SessionID.make(sessionID) }) })
          .pipe(Effect.map((items) => items.map(toAutomation))),
      )

    const create = (payload: Automation.CreateInput) => {
      const action = payload.action
      const promptTarget = action.type === "prompt" ? action.to : undefined
      const targetSession =
        action.type === "prompt" ? (action.session ?? (promptTarget && "session" in promptTarget ? promptTarget.session : undefined)) : undefined
      const targetAgent =
        action.type === "prompt" ? (action.agent ?? (promptTarget && "subagent" in promptTarget ? promptTarget.subagent : undefined)) : undefined
      const normalizedAction =
        action.type === "prompt"
          ? {
              ...action,
              ...(targetAgent === undefined ? {} : { agent: targetAgent }),
              ...(targetSession === undefined ? {} : { session: targetSession }),
            }
          : action
      const sessionID = payload.sessionID ?? (targetSession ? SessionID.make(targetSession) : undefined)
      return at(
        svc
          .create({
            ...(sessionID === undefined ? {} : { sessionID }),
            ...(payload.name === undefined ? {} : { name: payload.name }),
            when: toWhen(payload.trigger),
            action: normalizedAction,
            ...(payload.timeout === undefined ? {} : { timeout: payload.timeout }),
            ...(payload.expires === undefined ? {} : { expires: payload.expires }),
            ...(payload.ends === undefined ? {} : { ends: payload.ends }),
          })
          .pipe(
            Effect.map(toAutomation),
            Effect.catchTag("Schedule.InvalidError", invalid),
            Effect.catchTag("Schedule.DisabledError", invalid),
          ),
      )
    }

    const get = (automationID: ScheduleSchema.ID) =>
      at(
        svc.get(automationID).pipe(
          Effect.map(toAutomation),
          Effect.catchTag("Schedule.NotFoundError", notFound),
        ),
      )

    const update = (automationID: ScheduleSchema.ID, payload: Automation.UpdateInput) =>
      at(
        svc
          .update(automationID, {
            ...(payload.name === undefined ? {} : { name: payload.name }),
            ...(payload.trigger === undefined ? {} : { when: toWhen(payload.trigger) }),
            ...(payload.action === undefined
              ? {}
              : {
                  action: payload.action,
                  ...(payload.action.type === "prompt" && payload.action.session
                    ? { sessionID: SessionID.make(payload.action.session) }
                    : {}),
                }),
            ...(payload.timeout === undefined ? {} : { timeout: payload.timeout }),
            ...(payload.expires === undefined ? {} : { expires: payload.expires }),
          })
          .pipe(
            Effect.map(toAutomation),
            Effect.catchTag("Schedule.NotFoundError", notFound),
            Effect.catchTag("Schedule.InvalidError", invalid),
          ),
      )

    const remove = (automationID: ScheduleSchema.ID) =>
      at(
        svc.remove(automationID).pipe(
          Effect.as(HttpApiSchema.NoContent.make()),
          Effect.catchTag("Schedule.NotFoundError", notFound),
        ),
      )

    const pause = (automationID: ScheduleSchema.ID) =>
      at(
        svc.pause(automationID).pipe(
          Effect.map(toAutomation),
          Effect.catchTag("Schedule.NotFoundError", notFound),
        ),
      )

    const resume = (automationID: ScheduleSchema.ID) =>
      at(
        svc.resume(automationID).pipe(
          Effect.map(toAutomation),
          Effect.catchTag("Schedule.NotFoundError", notFound),
        ),
      )

    const run = (automationID: ScheduleSchema.ID) =>
      at(
        svc.runNow(automationID).pipe(
          Effect.map(toAutomation),
          Effect.catchTag("Schedule.NotFoundError", notFound),
          Effect.catchTag("Schedule.InvalidError", invalid),
        ),
      )

    return handlers
      .handle("automation.list", (ctx) => list(ctx.query.sessionID))
      .handle("automation.create", (ctx) => create(ctx.payload))
      .handle("automation.get", (ctx) => get(ctx.params.automationID))
      .handle("automation.update", (ctx) => update(ctx.params.automationID, ctx.payload))
      .handle("automation.remove", (ctx) => remove(ctx.params.automationID))
      .handle("automation.pause", (ctx) => pause(ctx.params.automationID))
      .handle("automation.resume", (ctx) => resume(ctx.params.automationID))
      .handle("automation.run", (ctx) => run(ctx.params.automationID))
      .handle("automation.experimentalList", (ctx) => list(ctx.query.sessionID))
      .handle("automation.experimentalCreate", (ctx) => create(ctx.payload))
      .handle("automation.experimentalGet", (ctx) => get(ctx.params.automationID))
      .handle("automation.experimentalUpdate", (ctx) => update(ctx.params.automationID, ctx.payload))
      .handle("automation.experimentalRemove", (ctx) => remove(ctx.params.automationID))
      .handle("automation.experimentalPause", (ctx) => pause(ctx.params.automationID))
      .handle("automation.experimentalResume", (ctx) => resume(ctx.params.automationID))
      .handle("automation.experimentalRun", (ctx) => run(ctx.params.automationID))
  }),
)
