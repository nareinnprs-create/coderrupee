import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, OpenApi } from "effect/http-api"

export const ServerInfo = Schema.Struct({
  version: Schema.String,
  pid: Schema.Number,
  hostname: Schema.optional(Schema.String),
  urls: Schema.Array(Schema.String),
  paths: Schema.Struct({ tmp: Schema.String }),
}).annotate({ identifier: "ServerInfo" })

export const HealthGroup = HttpApiGroup.make("server.health")
  .add(
    HttpApiEndpoint.get("health.get", "/api/health", {
      success: Schema.Struct({ healthy: Schema.Literal(true) }),
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "v2.health.get",
        summary: "Check server health",
        description: "Check whether the API server is ready to accept requests.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get("health.info", "/api/info", {
      success: ServerInfo,
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "v2.info.get",
        summary: "Get server info",
        description:
          "Version, pid and local paths for this server. The CLI service registry, WSL sidecars and SSH servers probe it to decide whether a running server is theirs.",
      }),
    ),
  )
