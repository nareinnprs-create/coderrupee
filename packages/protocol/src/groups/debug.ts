import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema, OpenApi } from "effect/http-api"
import { InvalidRequestError, UnknownError } from "../errors"
import { LocationQuery, locationQueryOpenApi } from "./location"

const HeapDumpMemory = Schema.Struct({
  rss: Schema.Number,
  heapTotal: Schema.Number,
  heapUsed: Schema.Number,
  external: Schema.Number,
  arrayBuffers: Schema.Number,
}).annotate({
  identifier: "HeapDumpMemory",
  description:
    "The server process's memory in bytes, read just before the snapshot (Node's process.memoryUsage()). rss covers native memory the snapshot cannot show.",
})

export const DebugGroup = HttpApiGroup.make("server.debug").add(
  HttpApiEndpoint.post("debug.heapDump", "/api/debug/heap-dump", {
    query: Schema.Struct({
      directory: Schema.optional(
        Schema.String.annotate({
          description:
            "Absolute server-local directory to write the snapshot into, created when missing. Defaults to the server's log directory.",
        }),
      ),
    }),
    success: Schema.Struct({ path: Schema.String, pid: Schema.Int, memory: HeapDumpMemory }),
    error: [InvalidRequestError, UnknownError],
  }).annotateMerge(
    OpenApi.annotations({
      identifier: "v2.debug.heapDump",
      summary: "Write a heap snapshot",
      description:
        "Write a JavaScript heap snapshot of the server process into its log directory, or the requested directory, and return the server-local path once the file is complete. Pauses the server while the heap serializes and can temporarily increase its memory use. The snapshot can contain credentials, prompts, and file contents.",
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
    HttpApiEndpoint.delete("debug.locationDelete", "/api/debug/location", {
      query: LocationQuery,
      success: HttpApiSchema.NoContent,
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "debug.location.evict",
          summary: "Evict a loaded location",
          description: "Dispose the requested location's cached services so its next use boots them fresh.",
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
