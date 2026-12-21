export * as SessionAsset from "./session-asset.js"

import { Schema } from "effect"
import { NonNegativeInt, optional } from "./schema.js"
import { Session } from "./session.js"
import { SessionMessage } from "./session-message.js"

export const Hash = Schema.String.check(Schema.isPattern(/^[0-9a-f]{64}$/u)).annotate({
  identifier: "Session.Asset.Hash",
})

export interface Info extends Schema.Schema.Type<typeof Info> {}
export const Info = Schema.Struct({
  sessionID: Session.ID,
  messageID: optional(SessionMessage.ID),
  hash: Hash,
  uri: Schema.String,
  mime: Schema.String,
  bytes: NonNegativeInt,
  name: optional(Schema.String),
}).annotate({ identifier: "Session.Asset.Info" })
