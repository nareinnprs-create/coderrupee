export * as SessionExtraEvent from "./session-extra-event.js"

import { Schema } from "effect"
import { define, inventory } from "./event.js"
import { Instruction } from "./instruction.js"
import { Money } from "./money.js"
import { NonNegativeInt, optional } from "./schema.js"
import { TokenUsage } from "./token-usage.js"
import { SessionAsset } from "./session-asset.js"
import { SessionError } from "./session-error.js"
import { SessionID } from "./session-id.js"
import { SessionMessage } from "./session-message.js"
import { Skill } from "./skill.js"

const options = (version: number) =>
  ({
    durable: {
      aggregate: "sessionID",
      version,
    },
  }) as const

export const MessageContentUpdated = define({
  type: "session.message.content.updated",
  schema: {
    sessionID: SessionID,
    messageID: SessionMessage.ID,
    content: Schema.Array(SessionMessage.AssistantContent),
  },
})
export type MessageContentUpdated = typeof MessageContentUpdated.Type

export const ToolDurable = define({
  type: "session.tool.durable",
  ...options(49),
  schema: {
    sessionID: SessionID,
    assistantMessageID: SessionMessage.ID,
    id: Schema.String,
    data: Schema.Unknown,
  },
})
export type ToolDurable = typeof ToolDurable.Type

export const AssetAdded = define({
  type: "session.asset.added",
  schema: { sessionID: SessionID, asset: SessionAsset.Info },
})
export type AssetAdded = typeof AssetAdded.Type
export const AssetRemoved = define({
  type: "session.asset.removed",
  schema: { sessionID: SessionID, assetID: Schema.String },
})
export type AssetRemoved = typeof AssetRemoved.Type
export const AssetUpdated = define({
  type: "session.asset.updated",
  schema: { sessionID: SessionID, asset: SessionAsset.Info },
})
export type AssetUpdated = typeof AssetUpdated.Type

export const InstructionsUpdated = define({
  type: "session.instructions.updated",
  ...options(39),
  schema: {
    sessionID: SessionID,
    delta: Instruction.Delta,
    text: optional(Schema.String),
  },
})
export type InstructionsUpdated = typeof InstructionsUpdated.Type

export const SkillActivated = define({
  type: "session.skill.activated",
  ...options(49),
  schema: {
    sessionID: SessionID,
    id: Skill.ID,
    name: Skill.Name,
    text: Schema.String,
  },
})
export type SkillActivated = typeof SkillActivated.Type

export const RetryScheduled = define({
  type: "session.retry.scheduled",
  ...options(49),
  schema: {
    sessionID: SessionID,
    assistantMessageID: SessionMessage.ID,
    attempt: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
    at: NonNegativeInt,
    error: SessionError.Error,
  },
})
export type RetryScheduled = typeof RetryScheduled.Type

export const CompactionFailed = define({
  type: "session.compaction.failed",
  schema: {
    sessionID: SessionID,
    reason: Schema.Literals(["auto", "manual"]),
    error: SessionError.Error,
    inputID: optional(SessionMessage.ID),
    cost: optional(Money.USD),
    tokens: optional(TokenUsage.Info),
  },
})
export type CompactionFailed = typeof CompactionFailed.Type

export const Event = {
  MessageContentUpdated,
  ToolDurable,
  AssetAdded,
  AssetRemoved,
  AssetUpdated,
  InstructionsUpdated,
  SkillActivated,
  RetryScheduled,
  CompactionFailed,
  Definitions: inventory(
    MessageContentUpdated,
    ToolDurable,
    AssetAdded,
    AssetRemoved,
    AssetUpdated,
    InstructionsUpdated,
    SkillActivated,
    RetryScheduled,
    CompactionFailed,
  ),
  DurableDefinitions: inventory(
    ToolDurable,
    InstructionsUpdated,
    SkillActivated,
    RetryScheduled,
  ),
}
