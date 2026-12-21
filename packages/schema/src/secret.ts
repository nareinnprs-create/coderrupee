export * as EnvSecret from "./secret.js"

import { Schema } from "effect"
import { define, inventory } from "./event.js"
import { ascending } from "./identifier.js"
import { DateTimeUtcFromMillis, optional, statics } from "./schema.js"

export const ID = Schema.String.check(Schema.isStartingWith("sec_")).pipe(
  Schema.brand("EnvSecret.ID"),
  Schema.annotate({ identifier: "EnvSecret.ID" }),
  statics((schema) => ({ create: () => schema.make("sec_" + ascending()) })),
)
export type ID = typeof ID.Type

export const Scope = Schema.Literals(["global", "project"]).annotate({ identifier: "EnvSecret.Scope" })
export type Scope = typeof Scope.Type

export const Name = Schema.String.check(Schema.isPattern(/^[A-Za-z_][A-Za-z0-9_]*$/u)).annotate({
  identifier: "EnvSecret.Name",
  description: "Environment variable name",
})
export type Name = typeof Name.Type

/** Write-only summary: never carries the secret value. */
export const Summary = Schema.Struct({
  id: ID,
  name: Name,
  scope: Scope,
  projectID: optional(Schema.String),
  masked: Schema.String,
  bytes: Schema.Int,
  time: Schema.Struct({ created: DateTimeUtcFromMillis, updated: DateTimeUtcFromMillis }),
}).annotate({ identifier: "EnvSecret.Summary" })
export type Summary = typeof Summary.Type

export const Metadata = Summary.annotate({ identifier: "EnvSecret.Metadata" })
export type Metadata = typeof Metadata.Type

export const SetInput = Schema.Struct({
  name: Name,
  value: Schema.String.check(Schema.isMinLength(1)),
  scope: optional(Scope),
  projectID: optional(Schema.String),
}).annotate({ identifier: "EnvSecret.SetInput" })
export type SetInput = typeof SetInput.Type

const Updated = define({
  type: "env_secret.updated",
  schema: {
    id: ID,
    name: Name,
    scope: Scope,
    projectID: optional(Schema.String),
    removed: Schema.Boolean,
  },
})

export const Event = { Updated, Definitions: inventory(Updated) }
