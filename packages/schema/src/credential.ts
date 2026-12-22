export * as Credential from "./credential.js"

import { Schema } from "effect"
import { define, inventory } from "./event.js"
import { optional } from "./schema.js"
import { IntegrationID, IntegrationMethodID } from "./integration-id.js"
import { ascending } from "./identifier.js"
import { NonNegativeInt, statics } from "./schema.js"

export const ID = Schema.String.pipe(
  Schema.brand("Credential.ID"),
  statics((schema) => ({ create: () => schema.make("cred_" + ascending()) })),
)
export type ID = typeof ID.Type

export interface OAuth extends Schema.Schema.Type<typeof OAuth> {}
export const OAuth = Schema.Struct({
  type: Schema.Literal("oauth"),
  methodID: IntegrationMethodID,
  refresh: Schema.String,
  access: Schema.String,
  expires: NonNegativeInt,
  metadata: optional(Schema.Record(Schema.String, Schema.Unknown)),
}).annotate({ identifier: "Credential.OAuth" })

export interface Key extends Schema.Schema.Type<typeof Key> {}
export const Key = Schema.Struct({
  type: Schema.Literal("key"),
  key: Schema.String,
  metadata: optional(Schema.Record(Schema.String, Schema.Unknown)),
}).annotate({ identifier: "Credential.Key" })

export const Value = Schema.Union([OAuth, Key])
  .pipe(Schema.toTaggedUnion("type"))
  .annotate({ identifier: "Credential.Value" })
export type Value = Schema.Schema.Type<typeof Value>

export interface Entry extends Schema.Schema.Type<typeof Entry> {}
export const Entry = Schema.Struct({
  id: ID,
  integrationID: IntegrationID,
  label: Schema.String,
  active: Schema.Boolean,
  value: Value,
}).annotate({ identifier: "Credential.Entry" })

export const CreateInput = Schema.Struct({
  id: ID.pipe(optional),
  integrationID: IntegrationID,
  label: Schema.String.pipe(optional),
  value: Value,
  activate: Schema.Boolean.pipe(optional),
}).annotate({ identifier: "Credential.CreateInput" })

const Updated = define({
  type: "credential.updated",
  schema: {
    integrationID: IntegrationID,
    credentialID: ID,
  },
})
const Switched = define({
  type: "credential.switched",
  schema: {
    integrationID: IntegrationID,
    credentialID: Schema.Union([ID, Schema.Null]),
  },
})
export const Event = { Updated, Switched, Definitions: inventory(Updated, Switched) }
