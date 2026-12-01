import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, OpenApi } from "effect/http-api"
import { Authorization } from "../middleware/authorization"
import { LocationQuery, locationQueryOpenApi } from "./location"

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
    // Groups added after makeApi() do not inherit the API-level middleware.
    .middleware(Authorization)
    .middleware(locationMiddleware)
