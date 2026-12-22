export * as Automation from "./automation.js"

import { Schema } from "effect"
import { DateTimeUtcFromMillis, NonNegativeInt, PositiveInt, optional } from "./schema.js"
import { SessionID } from "./session-id.js"
import { ID as ScheduleID } from "./schedule.js"

export const Trigger = Schema.Union([
  Schema.Struct({ type: Schema.tag("cron"), cron: Schema.String, tz: optional(Schema.String) }),
  Schema.Struct({ type: Schema.tag("every"), every: Schema.String, tz: optional(Schema.String) }),
  Schema.Struct({ type: Schema.tag("at"), at: Schema.String, tz: optional(Schema.String) }),
  Schema.Struct({
    type: Schema.tag("event"),
    server: Schema.String,
    event: Schema.String,
    args: optional(Schema.Record(Schema.String, Schema.Unknown)),
  }),
]).pipe(Schema.toTaggedUnion("type"), Schema.annotate({ identifier: "Automation.Trigger" }))
export type Trigger = typeof Trigger.Type

export const Target = Schema.Union([
  Schema.Struct({ session: Schema.String }),
  Schema.Struct({ subagent: Schema.String, model: optional(Schema.String) }),
]).annotate({ identifier: "Automation.Target" })
export type Target = typeof Target.Type

export const Action = Schema.Union([
  Schema.Struct({
    type: Schema.tag("prompt"),
    prompt: Schema.String,
    agent: optional(Schema.String),
    session: optional(Schema.String),
    to: optional(Target),
  }),
  Schema.Struct({ type: Schema.tag("code"), code: Schema.String, timeout: optional(PositiveInt) }),
  Schema.Struct({ type: Schema.tag("shell"), command: Schema.String, timeout: optional(PositiveInt) }),
]).pipe(Schema.toTaggedUnion("type"), Schema.annotate({ identifier: "Automation.Action" }))
export type Action = typeof Action.Type

export const Status = Schema.Literals(["active", "paused", "done"]).annotate({ identifier: "Automation.Status" })
export type Status = typeof Status.Type

export const Outcome = Schema.Literals(["fired", "late", "skipped", "disabled", "failed", "expired"]).annotate({
  identifier: "Automation.Outcome",
})
export type Outcome = typeof Outcome.Type

export const AuditEntry = Schema.Struct({
  at: DateTimeUtcFromMillis,
  outcome: Schema.String,
  action: Schema.String,
  detail: optional(Schema.String),
}).annotate({ identifier: "Automation.AuditEntry" })
export type AuditEntry = typeof AuditEntry.Type

export const Info = Schema.Struct({
  id: ScheduleID,
  projectID: optional(Schema.String),
  directory: optional(Schema.String),
  sessionID: optional(SessionID),
  name: optional(Schema.String),
  trigger: Trigger,
  tz: Schema.String,
  action: Action,
  status: Status,
  nextDueAt: optional(DateTimeUtcFromMillis),
  expires: optional(DateTimeUtcFromMillis),
  timeout: optional(PositiveInt),
  runCount: NonNegativeInt,
  running: Schema.Boolean,
  lastOutcome: optional(Outcome),
  lastFiredAt: optional(DateTimeUtcFromMillis),
  lastRunAt: optional(DateTimeUtcFromMillis),
  lastOutput: optional(Schema.String),
  state: optional(Schema.Unknown),
  audit: optional(Schema.Array(AuditEntry)),
  time: Schema.Struct({ created: DateTimeUtcFromMillis, updated: DateTimeUtcFromMillis }),
}).annotate({ identifier: "Automation.Info" })
export type Info = typeof Info.Type

export const CreateInput = Schema.Struct({
  sessionID: optional(SessionID),
  directory: optional(Schema.String),
  state: optional(Schema.Unknown),
  name: optional(Schema.String),
  trigger: Trigger,
  action: Action,
  timeout: optional(PositiveInt),
  expires: optional(DateTimeUtcFromMillis),
  ends: optional(
    Schema.Struct({
      after: optional(Schema.String),
      at: optional(Schema.String),
      times: optional(PositiveInt),
    }),
  ),
}).annotate({ identifier: "Automation.CreateInput" })
export type CreateInput = typeof CreateInput.Type

export const UpdateInput = Schema.Struct({
  name: optional(Schema.String),
  trigger: optional(Trigger),
  action: optional(Action),
  timeout: optional(PositiveInt),
  expires: optional(DateTimeUtcFromMillis),
}).annotate({ identifier: "Automation.UpdateInput" })
export type UpdateInput = typeof UpdateInput.Type
