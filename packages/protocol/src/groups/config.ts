import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema, OpenApi } from "effect/http-api"
import { InvalidRequestError, ServiceUnavailableError } from "../errors"
import { Authorization } from "../middleware/authorization"
import { LocationQuery, locationQueryOpenApi } from "./location"

// A partial config patch. Values are validated by the server's config loader after the
// patch is merged into the global document, so both v1 (`provider`) and v2 (`providers`)
// keys are accepted here.
export const ConfigPatch = Schema.Struct({
  $schema: Schema.optional(Schema.String),
  shell: Schema.optional(Schema.String),
  model: Schema.optional(Schema.String),
  small_model: Schema.optional(Schema.String),
  default_agent: Schema.optional(Schema.String),
  subagent_models: Schema.optional(Schema.Unknown),
  stack: Schema.optional(Schema.Unknown),
  autoupdate: Schema.optional(Schema.Unknown),
  share: Schema.optional(Schema.String),
  autoshare: Schema.optional(Schema.Boolean),
  channel: Schema.optional(Schema.String),
  enterprise: Schema.optional(Schema.Unknown),
  username: Schema.optional(Schema.String),
  timezone: Schema.optional(Schema.String),
  automations: Schema.optional(Schema.Boolean),
  permissions: Schema.optional(Schema.Unknown),
  permission: Schema.optional(Schema.Unknown),
  policies: Schema.optional(Schema.Unknown),
  agents: Schema.optional(Schema.Unknown),
  agent: Schema.optional(Schema.Unknown),
  mode: Schema.optional(Schema.Unknown),
  snapshots: Schema.optional(Schema.Boolean),
  snapshot: Schema.optional(Schema.Boolean),
  watcher: Schema.optional(Schema.Unknown),
  formatter: Schema.optional(Schema.Unknown),
  lsp: Schema.optional(Schema.Unknown),
  attachments: Schema.optional(Schema.Unknown),
  attachment: Schema.optional(Schema.Unknown),
  tool_output: Schema.optional(Schema.Unknown),
  mcp: Schema.optional(Schema.Unknown),
  compaction: Schema.optional(Schema.Unknown),
  session: Schema.optional(Schema.Unknown),
  skills: Schema.optional(Schema.Unknown),
  commands: Schema.optional(Schema.Unknown),
  command: Schema.optional(Schema.Unknown),
  instructions: Schema.optional(Schema.Unknown),
  references: Schema.optional(Schema.Unknown),
  reference: Schema.optional(Schema.Unknown),
  plugins: Schema.optional(Schema.Unknown),
  plugin: Schema.optional(Schema.Unknown),
  experimental: Schema.optional(Schema.Unknown),
  providers: Schema.optional(Schema.Unknown),
  provider: Schema.optional(Schema.Unknown),
  disabled_providers: Schema.optional(Schema.Array(Schema.String)),
  enabled_providers: Schema.optional(Schema.Array(Schema.String)),
  localModels: Schema.optional(Schema.Unknown),
  freeModel: Schema.optional(Schema.Unknown),
  router: Schema.optional(Schema.Unknown),
  update: Schema.optional(Schema.Unknown),
}).annotate({ identifier: "ConfigPatch" })
export type ConfigPatch = typeof ConfigPatch.Type

export const ConfigEntry = Schema.Union([
  Schema.Struct({
    type: Schema.Literal("document"),
    path: Schema.optional(Schema.String),
    info: Schema.Unknown,
  }),
  Schema.Struct({
    type: Schema.Literal("directory"),
    directory: Schema.String,
    info: Schema.Unknown,
  }),
]).annotate({ identifier: "ConfigEntry" })

export const ConfigShellOption = Schema.Struct({
  path: Schema.String,
  name: Schema.String,
  acceptable: Schema.Boolean,
}).annotate({ identifier: "ConfigShellOption" })

// The renderer reads the loaded config documents (and the shells available on the machine).
// The fork's Config service exposes the merged config rather than the document list, so the
// global document is reported as one entry.
export const makeConfigGroup = (locationMiddleware: any) =>
  HttpApiGroup.make("server.config")
    .add(
      HttpApiEndpoint.get("config.get", "/api/config", {
        query: LocationQuery,
        success: Schema.Array(ConfigEntry),
      })
        .annotateMerge(locationQueryOpenApi)
        .annotateMerge(
          OpenApi.annotations({
            identifier: "v2.config.get",
            summary: "Get config",
            description: "The configuration documents that apply to this location.",
          }),
        ),
    )
    .add(
      HttpApiEndpoint.get("config.shells", "/api/config/shell", {
        success: Schema.Array(ConfigShellOption),
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "v2.config.shells",
          summary: "List shells",
          description: "Shells available on this machine, and whether each is acceptable to use.",
        }),
      ),
    )
    .add(
      HttpApiEndpoint.patch("config.update", "/api/config", {
        query: LocationQuery,
        payload: ConfigPatch,
        success: HttpApiSchema.NoContent,
        error: [InvalidRequestError, ServiceUnavailableError],
      })
        .annotateMerge(locationQueryOpenApi)
        .annotateMerge(
          OpenApi.annotations({
            identifier: "v2.config.update",
            summary: "Update config",
            description:
              "Patch the highest-precedence global configuration document, preserving comments, and reload configuration-dependent services.",
          }),
        ),
    )
    // Groups added after makeApi() do not inherit the API-level middleware.
    .middleware(Authorization)
    .middleware(locationMiddleware)
