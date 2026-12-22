export * as Plugin from "./plugin.js"

import { Schema } from "effect"
import { define, inventory } from "./event.js"
import { optional } from "./schema.js"

export const ID = Schema.String.pipe(Schema.brand("Plugin.ID"), Schema.annotate({ identifier: "Plugin.ID" }))
export type ID = typeof ID.Type

export const Source = Schema.Union([
  Schema.Struct({ type: Schema.Literal("builtin") }),
  Schema.Struct({
    type: Schema.Literal("package"),
    target: Schema.String,
    version: Schema.String.pipe(optional),
    outdated: Schema.Literal(true).pipe(optional),
    updating: Schema.Literal(true).pipe(optional),
  }),
  Schema.Struct({ type: Schema.Literal("local"), path: Schema.String }),
  Schema.Struct({ type: Schema.Literal("sdk") }),
]).annotate({ identifier: "Plugin.Source" })
export type Source = typeof Source.Type

export const Features = Schema.Struct({
  server: Schema.Literal(true).pipe(optional),
  tui: Schema.Literal(true).pipe(optional),
  rpc: Schema.Literal(true).pipe(optional),
  /** The package exports `./gui-experimental`, the GUI bundle the desktop app loads. */
  gui: Schema.Literal(true).pipe(optional),
}).annotate({ identifier: "Plugin.Features" })
export type Features = typeof Features.Type

export const GuiFile = Schema.Struct({
  path: Schema.String,
  content: Schema.String,
}).annotate({ identifier: "Plugin.GuiFile" })
export type GuiFile = typeof GuiFile.Type

/** A plugin's prebuilt CommonJS `./gui-experimental` bundle. */
export interface GuiBundle extends Schema.Schema.Type<typeof GuiBundle> {}
export const GuiBundle = Schema.Struct({
  /** Folder holding the plugin's GUI manifest and source files. */
  directory: Schema.String,
  /** The manifest descriptor exported by the plugin's `./gui-experimental` entry. */
  manifest: Schema.String,
  /** An opaque value that changes whenever the plugin, its options or its bundle change. */
  revision: Schema.String,
  /** The plugin's options from its config entry, as its server entry receives them. */
  options: Schema.Record(Schema.String, Schema.Json),
  files: Schema.optional(Schema.Array(GuiFile)),
  filesError: Schema.optional(Schema.String),
  /** The bundle's CommonJS code (CoderRupee desktop compatibility). */
  code: Schema.optional(Schema.String),
}).annotate({ identifier: "Plugin.GuiBundle" })

export const State = Schema.Union([
  Schema.Struct({ status: Schema.Literal("active") }),
  Schema.Struct({ status: Schema.Literal("failed"), error: Schema.String, ref: Schema.String.pipe(optional) }),
]).annotate({ identifier: "Plugin.State" })
export type State = typeof State.Type

export interface Info extends Schema.Schema.Type<typeof Info> {}
export const Info = Schema.Struct({
  id: ID.pipe(optional),
  source: Source,
  features: Features,
  state: State,
}).annotate({ identifier: "Plugin.Info" })

const Added = define({
  type: "plugin.added",
  schema: { id: ID },
})
const Updated = define({
  type: "plugin.updated",
  schema: {},
})
export const Event = { Added, Updated, Definitions: inventory(Added, Updated) }
