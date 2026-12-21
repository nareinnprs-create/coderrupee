import { DateTime, Effect, Schema } from "effect"
import { Schedule as ScheduleSchema } from "@coderrupee/schema/schedule"
import { Schedule } from "@/session/schedule"
import * as Tool from "./tool"

const WhenInput = Schema.Struct({
  in: Schema.optional(Schema.String).annotate({
    description: 'One-shot: fire once after this duration, e.g. "20 minutes".',
  }),
  at: Schema.optional(Schema.String).annotate({
    description: 'One-shot: fire once at this time, e.g. "2026-10-27T09:00".',
  }),
  every: Schema.optional(Schema.String).annotate({
    description: 'Repeating: fire every such duration, e.g. "1 hour". At least 1 minute.',
  }),
  cron: Schema.optional(Schema.String).annotate({
    description: 'Repeating: fire on this cron expression, e.g. "0 9 * * 1-5" (at most once a minute).',
  }),
  tz: Schema.optional(Schema.String).annotate({
    description: "IANA time zone for at/every/cron. Defaults to the configured timezone, then the local zone.",
  }),
})

const EndsInput = Schema.Struct({
  after: Schema.optional(Schema.String).annotate({ description: 'Stop the schedule after this duration, e.g. "8 hours".' }),
  at: Schema.optional(Schema.String).annotate({ description: "Stop the schedule at this time." }),
  times: Schema.optional(Schema.Number).annotate({ description: "Stop after this many fires." }),
})

const CreateParameters = Schema.Struct({
  name: Schema.optional(Schema.String).annotate({ description: "A short label for the schedule." }),
  when: WhenInput.annotate({
    description: "When it fires: exactly one of in, at, every, cron.",
  }),
  prompt: Schema.String.annotate({
    description: "The message this session receives when the schedule wakes. Write it with enough context to act on it without this conversation.",
  }),
  ends: Schema.optional(EndsInput).annotate({
    description: "Stops a repeating schedule at the first limit reached.",
  }),
  agent: Schema.optional(Schema.String).annotate({
    description: "Optional agent override for the prompt.",
  }),
})

const IDParameters = Schema.Struct({
  id: Schema.String.annotate({ description: "Schedule id from schedule_list." }),
})

function render(schedule: ScheduleSchema.Info): string {
  const next = schedule.nextDueAt ? DateTime.formatIso(schedule.nextDueAt) : undefined
  return [
    `id: ${schedule.id}`,
    schedule.name ? `name: ${schedule.name}` : undefined,
    `when: ${JSON.stringify(schedule.when)}`,
    `tz: ${schedule.tz}`,
    `status: ${schedule.status}`,
    next ? `next run: ${next}` : undefined,
    schedule.endsAt ? `ends: ${DateTime.formatIso(schedule.endsAt)}` : undefined,
    schedule.remainingRuns !== undefined ? `remaining runs: ${schedule.remainingRuns}` : undefined,
    `runs: ${schedule.runCount}`,
    schedule.lastOutcome ? `last outcome: ${schedule.lastOutcome}` : undefined,
    `prompt: ${schedule.action.type === "prompt" ? schedule.action.prompt : JSON.stringify(schedule.action)}`,
  ]
    .filter(Boolean)
    .join("\n")
}

function toWhen(input: Schema.Schema.Type<typeof WhenInput>): ScheduleSchema.When {
  const tz = input.tz
  if (input.in !== undefined) return { type: "in", in: input.in, tz }
  if (input.at !== undefined) return { type: "at", at: input.at, tz }
  if (input.every !== undefined) return { type: "every", every: input.every, tz }
  if (input.cron !== undefined) return { type: "cron", cron: input.cron, tz }
  throw new Error("when requires exactly one of in, at, every, cron")
}

export const ScheduleCreateTool = Tool.define(
  "schedule_create",
  Effect.gen(function* () {
    const schedule = yield* Schedule.Service
    return {
      description:
        "Schedule a prompt that wakes this session later: after a duration, at a time, on an interval, or on a cron. The session receives the prompt and acts on it autonomously at fire time.",
      parameters: CreateParameters,
      execute: (params: Schema.Schema.Type<typeof CreateParameters>, ctx: Tool.Context) =>
        Effect.gen(function* () {
          const created = yield* schedule
            .create({
              sessionID: ctx.sessionID,
              name: params.name,
              when: toWhen(params.when),
              ends: params.ends,
              action: {
                type: "prompt",
                prompt: params.prompt,
                ...(params.agent === undefined ? {} : { agent: params.agent }),
              },
            })
            .pipe(
              Effect.map((info) => ({
                title: "schedule created",
                metadata: { id: info.id },
                output: `Scheduled. ${render(info)}`,
              })),
              Effect.catch((e) =>
                Effect.succeed({
                  title: "schedule failed",
                  metadata: {},
                  output: e instanceof Error ? e.message : String(e),
                }),
              ),
            )
          return created
        }),
    }
  }),
)

export const ScheduleListTool = Tool.define(
  "schedule_list",
  Effect.gen(function* () {
    const schedule = yield* Schedule.Service
    return {
      description: "List this session's scheduled prompts with their status and next run time.",
      parameters: Schema.Struct({}),
      execute: () =>
        Effect.gen(function* () {
          const now = DateTime.formatIso(yield* DateTime.now)
          const all = yield* schedule.list()
          if (all.length === 0) {
            return { title: "schedules", metadata: { count: 0 }, output: `No schedules. Current time: ${now}` }
          }
          return {
            title: "schedules",
            metadata: { count: all.length },
            output: `Current time: ${now}\n\n${all.map(render).join("\n\n")}`,
          }
        }),
    }
  }),
)

export const SchedulePauseTool = Tool.define(
  "schedule_pause",
  Effect.gen(function* () {
    const schedule = yield* Schedule.Service
    return {
      description: "Pause a scheduled prompt. It will not fire until resumed.",
      parameters: IDParameters,
      execute: (params: Schema.Schema.Type<typeof IDParameters>, ctx: Tool.Context) =>
        Effect.gen(function* () {
          const paused = yield* schedule.pause(params.id as ScheduleSchema.ID).pipe(
            Effect.map((info) => ({
              title: "schedule paused",
              metadata: { id: params.id },
              output: `Paused. Next run: ${info.nextDueAt ? DateTime.formatIso(info.nextDueAt) : "none"}`,
            })),
            Effect.catch(() =>
              Effect.succeed({
                title: "schedule not found",
                metadata: { id: params.id },
                output: `Schedule not found: ${params.id}. Use schedule_list to get valid ids.`,
              }),
            ),
          )
          return paused
        }),
    }
  }),
)

export const ScheduleResumeTool = Tool.define(
  "schedule_resume",
  Effect.gen(function* () {
    const schedule = yield* Schedule.Service
    return {
      description: "Resume a paused scheduled prompt.",
      parameters: IDParameters,
      execute: (params: Schema.Schema.Type<typeof IDParameters>, ctx: Tool.Context) =>
        Effect.gen(function* () {
          const resumed = yield* schedule.resume(params.id as ScheduleSchema.ID).pipe(
            Effect.map((info) => ({
              title: "schedule resumed",
              metadata: { id: params.id },
              output: `Resumed. Next run: ${info.nextDueAt ? DateTime.formatIso(info.nextDueAt) : "none"}`,
            })),
            Effect.catch(() =>
              Effect.succeed({
                title: "schedule not found",
                metadata: { id: params.id },
                output: `Schedule not found: ${params.id}. Use schedule_list to get valid ids.`,
              }),
            ),
          )
          return resumed
        }),
    }
  }),
)

export const ScheduleDeleteTool = Tool.define(
  "schedule_delete",
  Effect.gen(function* () {
    const schedule = yield* Schedule.Service
    return {
      description: "Delete a scheduled prompt permanently.",
      parameters: IDParameters,
      execute: (params: Schema.Schema.Type<typeof IDParameters>, ctx: Tool.Context) =>
        Effect.gen(function* () {
          const removed = yield* schedule.remove(params.id as ScheduleSchema.ID).pipe(
            Effect.map(() => ({ title: "schedule deleted", metadata: { id: params.id }, output: `Deleted ${params.id}` })),
            Effect.catch(() =>
              Effect.succeed({
                title: "schedule not found",
                metadata: { id: params.id },
                output: `Schedule not found: ${params.id}. Use schedule_list to get valid ids.`,
              }),
            ),
          )
          return removed
        }),
    }
  }),
)
