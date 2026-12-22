export * as SessionContextUsage from "./session-context-usage.js"

import { Schema } from "effect"
import { Model } from "./model.js"
import { NonNegativeInt, optional } from "./schema.js"
import { SessionID } from "./session-id.js"

export const PromptSource = Schema.Literals(["live", "estimated"]).annotate({
  identifier: "SessionContextUsage.PromptSource",
})
export type PromptSource = typeof PromptSource.Type

export const RawSlot = Schema.Literals(["system", "tools", "messages"]).annotate({
  identifier: "SessionContextUsage.RawSlot",
})
export type RawSlot = typeof RawSlot.Type

export const RawRole = Schema.Literals(["system", "tools", "user", "assistant", "tool"]).annotate({
  identifier: "SessionContextUsage.RawRole",
})
export type RawRole = typeof RawRole.Type

export const BucketID = Schema.Literals([
  "codemode",
  "files",
  "shell",
  "agents",
  "media",
  "compaction",
  "notices",
  "skills",
  "agents_global",
  "agents_local",
  "mcp",
  "cm_catalog",
  "baseline",
  "reasoning",
  "chat",
]).annotate({ identifier: "SessionContextUsage.BucketID" })
export type BucketID = typeof BucketID.Type

export const ItemRefKind = Schema.Literals(["system", "tools", "instruction", "message", "part", "compaction"]).annotate({
  identifier: "SessionContextUsage.ItemRefKind",
})
export type ItemRefKind = typeof ItemRefKind.Type

export const ItemRef = Schema.Struct({
  kind: ItemRefKind,
  source: optional(Schema.String),
  messageID: optional(Schema.String),
  partID: optional(Schema.String),
  index: optional(NonNegativeInt),
  name: optional(Schema.String),
  toolName: optional(Schema.String),
}).annotate({ identifier: "SessionContextUsage.ItemRef" })
export type ItemRef = typeof ItemRef.Type

export const RawPart = Schema.Struct({
  index: NonNegativeInt,
  slot: RawSlot,
  wire: Schema.String,
  role: RawRole,
  category: BucketID,
  title: Schema.String,
  chars: NonNegativeInt,
  tokens: NonNegativeInt,
  offsetTokens: NonNegativeInt,
  meta: optional(Schema.String),
  ref: optional(ItemRef),
  text: optional(Schema.String),
}).annotate({ identifier: "SessionContextUsage.RawPart" })
export type RawPart = typeof RawPart.Type

export const RawInfo = Schema.Struct({
  sessionID: SessionID,
  throughSeq: NonNegativeInt,
  source: PromptSource,
  model: optional(Model.Ref),
  measuredPrompt: NonNegativeInt,
  parts: Schema.Array(RawPart),
  // Compatibility for clients reading the legacy context/raw message list.
  messages: optional(Schema.Array(Schema.Unknown)),
}).annotate({ identifier: "SessionContextUsage.RawInfo" })
export type RawInfo = typeof RawInfo.Type

export const PromptPart = Schema.Struct({
  label: Schema.String,
  source: Schema.String,
  chars: NonNegativeInt,
  tokens: NonNegativeInt,
  text: optional(Schema.String),
}).annotate({ identifier: "SessionContextUsage.PromptPart" })
export type PromptPart = typeof PromptPart.Type

export const Prompt = Schema.Struct({
  source: PromptSource,
  system: Schema.Array(PromptPart),
  tools: Schema.Array(PromptPart),
}).annotate({ identifier: "SessionContextUsage.Prompt" })
export type Prompt = typeof Prompt.Type

export const CacheTokens = Schema.Struct({
  input: NonNegativeInt,
  cacheRead: NonNegativeInt,
  cacheWrite: NonNegativeInt,
}).annotate({ identifier: "SessionContextUsage.CacheTokens" })
export type CacheTokens = typeof CacheTokens.Type

export const Cache = Schema.Struct({
  last: CacheTokens,
  session: CacheTokens,
  misses: NonNegativeInt,
}).annotate({ identifier: "SessionContextUsage.Cache" })
export type Cache = typeof Cache.Type

export const MediaDim = Schema.Struct({
  width: NonNegativeInt,
  height: NonNegativeInt,
  mime: Schema.String,
}).annotate({ identifier: "SessionContextUsage.MediaDim" })
export type MediaDim = typeof MediaDim.Type

export const Media = Schema.Struct({
  count: NonNegativeInt,
  bytes: NonNegativeInt,
  dims: optional(Schema.Array(MediaDim)),
}).annotate({ identifier: "SessionContextUsage.Media" })
export type Media = typeof Media.Type

export const Window = Schema.Struct({
  measured: NonNegativeInt,
  limit: NonNegativeInt,
  compactionTrigger: optional(NonNegativeInt),
  reserve: optional(NonNegativeInt),
  lastOutput: NonNegativeInt,
  lastReasoning: NonNegativeInt,
  model: optional(Model.Ref),
}).annotate({ identifier: "SessionContextUsage.Window" })
export type Window = typeof Window.Type

export const BucketItem = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  tokens: NonNegativeInt,
  chars: NonNegativeInt,
  ref: optional(ItemRef),
  inTok: optional(NonNegativeInt),
  outTok: optional(NonNegativeInt),
}).annotate({ identifier: "SessionContextUsage.BucketItem" })
export type BucketItem = typeof BucketItem.Type

export const Bucket = Schema.Struct({
  id: BucketID,
  tokens: NonNegativeInt,
  count: NonNegativeInt,
  items: Schema.Array(BucketItem),
  inTok: optional(NonNegativeInt),
  outTok: optional(NonNegativeInt),
}).annotate({ identifier: "SessionContextUsage.Bucket" })
export type Bucket = typeof Bucket.Type

export const Step = Schema.Struct({
  seq: NonNegativeInt,
  messageID: Schema.String,
  prompt: NonNegativeInt,
  input: NonNegativeInt,
  output: NonNegativeInt,
  reasoning: NonNegativeInt,
  cacheRead: NonNegativeInt,
  cacheWrite: NonNegativeInt,
  delta: Schema.Int,
  primary: optional(BucketID),
  label: Schema.String,
}).annotate({ identifier: "SessionContextUsage.Step" })
export type Step = typeof Step.Type

export const Info = Schema.Struct({
  sessionID: SessionID,
  throughSeq: NonNegativeInt,
  compacted: Schema.Boolean,
  compactionCount: NonNegativeInt,
  estimatedTotal: NonNegativeInt,
  window: Window,
  cache: Cache,
  media: Media,
  prompt: Prompt,
  buckets: Schema.Array(Bucket),
  steps: Schema.Array(Step),
  // Compatibility fields kept for the existing CoderRupee context tab.
  messages: optional(NonNegativeInt),
  tokens: optional(Schema.Unknown),
  contextTokens: optional(NonNegativeInt),
  cost: optional(Schema.Number),
}).annotate({ identifier: "SessionContextUsage.Info" })
export type Info = typeof Info.Type
