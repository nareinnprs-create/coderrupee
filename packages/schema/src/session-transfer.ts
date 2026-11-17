export * as SessionTransfer from "./session-transfer"

import { Schema } from "effect"
import { Session } from "./session"
import { SessionMessage } from "./session-message"

export interface Data extends Schema.Schema.Type<typeof Data> {}
export const Data = Schema.Struct({
  info: Session.Info,
  messages: Schema.Array(SessionMessage.Message),
}).annotate({ identifier: "SessionTransfer.Data" })
