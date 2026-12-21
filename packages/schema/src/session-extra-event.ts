export * as SessionExtraEvent from "./session-extra-event.js"

import { Schema } from "effect"
import { define, inventory } from "./event.js"
import { DateTimeUtcFromMillis, optional } from "./schema.js"
import { SessionID } from "./session-id.js"

const Base = {
  timestamp: DateTimeUtcFromMillis,
  sessionID: SessionID,
}

export const MessageContentUpdated = define({
  type: "session.message.content.updated",
  schema: {
    ...Base,
    messageID: optional(Schema.String),
    content: Schema.String,
  },
})
export type MessageContentUpdated = typeof MessageContentUpdated.Type

export const ToolDurable = define({
  type: "session.tool.durable",
  schema: {
    ...Base,
    callID: optional(Schema.String),
    name: optional(Schema.String),
    state: Schema.String,
  },
})
export type ToolDurable = typeof ToolDurable.Type

export const AssetAdded = define({
  type: "session.asset.added",
  schema: { ...Base, hash: Schema.String, mime: Schema.String, bytes: Schema.Number },
})
export const AssetRemoved = define({
  type: "session.asset.removed",
  schema: { ...Base, hash: Schema.String },
})
export const AssetUpdated = define({
  type: "session.asset.updated",
  schema: { ...Base, hash: Schema.String, mime: Schema.String, bytes: Schema.Number },
})

export const InstructionsUpdated = define({
  type: "session.instructions.updated",
  schema: {
    ...Base,
    key: optional(Schema.String),
    removed: Schema.Boolean,
  },
})

export const SkillActivated = define({
  type: "session.skill.activated",
  schema: { ...Base, skill: Schema.String },
})

export const RetryScheduled = define({
  type: "session.retry.scheduled",
  schema: { ...Base, attempt: Schema.Number, delay: Schema.Number },
})

export const Event = {
  MessageContentUpdated,
  ToolDurable,
  AssetAdded,
  AssetRemoved,
  AssetUpdated,
  InstructionsUpdated,
  SkillActivated,
  RetryScheduled,
  Definitions: inventory(
    MessageContentUpdated,
    ToolDurable,
    AssetAdded,
    AssetRemoved,
    AssetUpdated,
    InstructionsUpdated,
    SkillActivated,
    RetryScheduled,
  ),
}
