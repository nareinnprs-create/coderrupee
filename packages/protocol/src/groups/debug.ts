import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, OpenApi } from "effect/unstable/httpapi"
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
