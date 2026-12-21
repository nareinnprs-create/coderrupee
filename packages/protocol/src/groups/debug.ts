import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, OpenApi } from "effect/http-api"
import { UnknownError } from "../errors"

export const DebugGroup = HttpApiGroup.make("server.debug").add(
  HttpApiEndpoint.post("debug.heapDump", "/api/debug/heap-dump", {
    success: Schema.Struct({ path: Schema.String, pid: Schema.Int }),
    error: UnknownError,
  }).annotateMerge(
    OpenApi.annotations({
      identifier: "v2.debug.heapDump",
      summary: "Write a heap snapshot",
      description:
        "Write a JavaScript heap snapshot of the server process into its log directory and return the server-local path once the file is complete. Pauses the server while the heap serializes and can temporarily increase its memory use. The snapshot can contain credentials, prompts, and file contents.",
    }),
  ),
)
  .add(
    HttpApiEndpoint.get("debug.locationList", "/api/debug/location", {
      success: Schema.Array(
        Schema.Struct({
          directory: Schema.String,
          workspaceID: Schema.optional(Schema.String),
        }),
      ),
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "v2.debug.location.list",
        summary: "List loaded locations",
        description: "List location service maps currently loaded by this server process.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("debug.locationEvict", "/api/debug/location/evict", {
      payload: Schema.Struct({
        directory: Schema.String,
        workspaceID: Schema.optional(Schema.String),
      }),
      success: Schema.Struct({ evicted: Schema.Boolean }),
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "v2.debug.location.evict",
        summary: "Evict loaded location",
        description: "Invalidate a loaded location's service map so its services rebuild on next use.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get("crashes.list", "/api/crashes", {
      success: Schema.Array(
        Schema.Struct({
          kind: Schema.String,
          message: Schema.String,
          stack: Schema.optional(Schema.String),
          at: Schema.String,
          app_version: Schema.String,
          platform: Schema.String,
        }),
      ),
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "v2.debug.crashes",
        summary: "List recent crash reports",
        description: "Return the most recent redacted crash reports kept on this machine.",
      }),
    ),
  )
