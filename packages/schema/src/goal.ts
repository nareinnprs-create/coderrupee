export * as Goal from "./goal.js"

import { Schema } from "effect"
import { define, inventory } from "./event.js"
import { Rpc } from "./rpc.js"
import { optional } from "./schema.js"
import { SessionID } from "./session-id.js"

export const Status = Schema.Literals(["active", "paused", "complete"])
export type Status = typeof Status.Type

export const State = Schema.Struct({
  id: Schema.String,
  objective: Schema.String,
  status: Status,
  /** Why the goal last changed: the reviewer's reason, or what paused it. */
  reason: optional(Schema.String),
  /** Continuations sent since the goal was set or last resumed. */
  rounds: Schema.Number,
  /** A backstop for loops that stall detection misses. */
  maxRounds: Schema.Number,
  /** Rounds in a row without progress: no tool calls, or the same reason as the round before. */
  stalls: optional(Schema.Number),
  /** The server process that armed the goal; a later process pauses instead of resuming on its own. */
  boot: Schema.String,
  updatedAt: Schema.Number,
}).annotate({ identifier: "Goal.State" })
export interface State extends Schema.Schema.Type<typeof State> {}

const Updated = define({
  type: "goal.updated",
  schema: {
    sessionID: SessionID,
    goal: Schema.NullOr(State),
  },
})
export const Event = { Updated, Definitions: inventory(Updated) }

// Upstream 2.2.7 RPC definition, ported additively so the re-based app's goal renderer compiles.
export const Definition = Rpc.define({
  id: "opencode.goal",
  methods: {
    get: {
      input: Schema.toStandardSchemaV1(Schema.Struct({ sessionID: Schema.String })),
      output: Schema.toStandardSchemaV1(Schema.NullOr(State)),
    },
  },
  events: {
    changed: {
      schema: Schema.toStandardSchemaV1(Schema.Struct({ sessionID: Schema.String, goal: Schema.NullOr(State) })),
    },
  },
})
