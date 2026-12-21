import { Schedule } from "@coderrupee/schema/schedule"
import { SessionID } from "@coderrupee/schema/session-id"
import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup, OpenApi } from "effect/http-api"
import { InvalidRequestError, ScheduleNotFoundError } from "../errors"
import { Authorization } from "../middleware/authorization"
import { InstanceContextMiddleware } from "../middleware/instance-context"
import { WorkspaceRoutingMiddleware, WorkspaceRoutingQuery } from "../middleware/workspace-routing"
import { described } from "./metadata"

const root = "/schedule"

export const ScheduleWhenInput = Schema.Struct({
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
    description: 'Repeating: fire on this cron expression, e.g. "0 9 * * 1-5".',
  }),
  tz: Schema.optional(Schema.String).annotate({
    description: "IANA time zone. Defaults to the configured timezone, then the local zone.",
  }),
}).annotate({ identifier: "ScheduleWhenInput" })

export const ScheduleEndsInput = Schema.Struct({
  after: Schema.optional(Schema.String).annotate({ description: 'Stop after this duration, e.g. "8 hours".' }),
  at: Schema.optional(Schema.String).annotate({ description: "Stop at this time." }),
  times: Schema.optional(Schema.Int.check(Schema.isGreaterThan(0))).annotate({ description: "Stop after this many fires." }),
}).annotate({ identifier: "ScheduleEndsInput" })

export const ScheduleCreatePayload = Schema.Struct({
  sessionID: SessionID,
  name: Schema.optional(Schema.String).annotate({ description: "A short label for the schedule." }),
  when: ScheduleWhenInput.annotate({ description: "When it fires: exactly one of in, at, every, cron." }),
  ends: Schema.optional(ScheduleEndsInput).annotate({ description: "Stops a repeating schedule at the first limit reached." }),
  prompt: Schema.String.check(Schema.isMinLength(1)).annotate({
    description: "The message the session receives when the schedule wakes.",
  }),
  agent: Schema.optional(Schema.String).annotate({
    description: "Optional agent override for the prompt.",
  }),
  session: Schema.optional(Schema.String).annotate({
    description: "Optional session override stored on the prompt action.",
  }),
})

const IDParams = { scheduleID: Schedule.ID }

export const ScheduleApi = HttpApi.make("schedule")
  .add(
    HttpApiGroup.make("schedule")
      .add(
        HttpApiEndpoint.get("schedule.list", root, {
          query: Schema.Struct({ ...WorkspaceRoutingQuery.fields, sessionID: Schema.optional(SessionID) }),
          success: described(Schema.Array(Schedule.Info), "Schedules, newest updates first"),
        }).annotateMerge(
          OpenApi.annotations({
            identifier: "schedule.list",
            summary: "List scheduled prompts",
            description: "List schedules, optionally scoped to one session.",
          }),
        ),
        HttpApiEndpoint.post("schedule.create", root, {
          query: WorkspaceRoutingQuery,
          payload: ScheduleCreatePayload,
          success: described(Schedule.Info, "The created schedule"),
          error: [InvalidRequestError],
        }).annotateMerge(
          OpenApi.annotations({
            identifier: "schedule.create",
            summary: "Create a scheduled prompt",
            description:
              "Schedule a prompt that wakes a session later: after a duration, at a time, on an interval, or on a cron. Requires experimental.schedules.",
          }),
        ),
        HttpApiEndpoint.post("schedule.pause", `${root}/:scheduleID/pause`, {
          params: IDParams,
          query: WorkspaceRoutingQuery,
          success: described(Schedule.Info, "The paused schedule"),
          error: [ScheduleNotFoundError],
        }).annotateMerge(
          OpenApi.annotations({
            identifier: "schedule.pause",
            summary: "Pause a scheduled prompt",
          }),
        ),
        HttpApiEndpoint.post("schedule.resume", `${root}/:scheduleID/resume`, {
          params: IDParams,
          query: WorkspaceRoutingQuery,
          success: described(Schedule.Info, "The resumed schedule"),
          error: [ScheduleNotFoundError],
        }).annotateMerge(
          OpenApi.annotations({
            identifier: "schedule.resume",
            summary: "Resume a paused scheduled prompt",
          }),
        ),
        HttpApiEndpoint.delete("schedule.remove", `${root}/:scheduleID`, {
          params: IDParams,
          query: WorkspaceRoutingQuery,
          success: described(Schema.Boolean, "Whether the schedule was removed"),
          error: [ScheduleNotFoundError],
        }).annotateMerge(
          OpenApi.annotations({
            identifier: "schedule.remove",
            summary: "Delete a scheduled prompt",
          }),
        ),
      )
      .annotateMerge(
        OpenApi.annotations({
          title: "schedule",
          description: "Scheduled prompt routes.",
        }),
      )
      .middleware(InstanceContextMiddleware)
      .middleware(WorkspaceRoutingMiddleware)
      .middleware(Authorization),
  )
  .annotateMerge(
    OpenApi.annotations({
      title: "coderrupee HttpApi",
      version: "0.0.1",
      description: "Effect HttpApi surface for instance routes.",
    }),
  )
