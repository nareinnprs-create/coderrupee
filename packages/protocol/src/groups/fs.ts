import { FileSystem } from "@coderrupee/schema/filesystem"
import { Location } from "@coderrupee/schema/location"
import { PositiveInt, RelativePath } from "@coderrupee/schema/schema"
import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema, OpenApi } from "effect/http-api"
import { FileNotFoundError, InvalidRequestError, ServiceUnavailableError } from "../errors"
import { LocationQuery, locationQueryOpenApi } from "./location"

const ListQuery = Schema.Struct({
  ...LocationQuery.fields,
  path: RelativePath.pipe(Schema.optional),
})

const FindQuery = Schema.Struct({
  ...LocationQuery.fields,
  query: FileSystem.FindInput.fields.query,
  type: FileSystem.FindInput.fields.type,
  limit: Schema.NumberFromString.pipe(Schema.decodeTo(PositiveInt), Schema.optional),
})

const WritePayload = Schema.Struct({
  path: RelativePath,
  content: Schema.String,
})

export const FileSystemGroup = HttpApiGroup.make("server.fs")
  .add(
    HttpApiEndpoint.get("fs.read", "/api/fs/read/*", {
      query: LocationQuery,
      success: Schema.Uint8Array.pipe(HttpApiSchema.asUint8Array()),
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "v2.fs.read",
          summary: "Read file",
          description: "Serve one file relative to the requested location.",
        }),
      ),
  )
  .add(
    HttpApiEndpoint.get("fs.list", "/api/fs/list", {
      query: ListQuery,
      success: Location.response(Schema.Array(FileSystem.Entry)),
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "v2.fs.list",
          summary: "List directory",
          description: "List direct children of one directory relative to the requested location.",
        }),
      ),
  )
  .add(
    HttpApiEndpoint.get("fs.find", "/api/fs/find", {
      query: FindQuery,
      success: Location.response(Schema.Array(FileSystem.Entry)),
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "v2.fs.find",
          summary: "Find files",
          description: "Find recursively ranked filesystem entries relative to the requested location.",
        }),
      ),
  )
  .add(
    HttpApiEndpoint.post("fs.write", "/api/fs/write", {
      query: LocationQuery,
      payload: WritePayload,
      success: Location.response(FileSystem.Write),
      error: InvalidRequestError,
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "v2.fs.write",
          summary: "Write file",
          description: "Write one file relative to the requested location. Paths escaping the location are rejected.",
        }),
      ),
  )
  .add(
    HttpApiEndpoint.post("fs.watch", "/api/experimental/fs/watch", {
      query: LocationQuery,
      payload: Schema.Struct({
        path: Schema.String.annotate({ description: "A file path relative to the requested location." }),
      }),
      success: HttpApiSchema.NoContent,
      error: [InvalidRequestError, FileNotFoundError, ServiceUnavailableError],
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.fs.watch",
          summary: "Watch file",
          description:
            "Watch one file relative to the requested location for 24 hours, publishing filesystem.changed on that location when it changes.",
        }),
      ),
  )
  .add(
    HttpApiEndpoint.delete("fs.unwatch", "/api/experimental/fs/watch", {
      query: LocationQuery,
      payload: Schema.Struct({
        path: Schema.String.annotate({ description: "A file path relative to the requested location." }),
      }),
      success: HttpApiSchema.NoContent,
      error: [InvalidRequestError, ServiceUnavailableError],
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.fs.unwatch",
          summary: "Unwatch file",
          description: "Stop watching one file relative to the requested location.",
        }),
      ),
  )
  .annotateMerge(
    OpenApi.annotations({
      title: "filesystem",
      description: "Experimental location-scoped filesystem routes.",
    }),
  )
