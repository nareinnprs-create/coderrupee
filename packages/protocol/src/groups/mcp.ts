import { Location } from "@coderrupee/schema/location"
import { Mcp } from "@coderrupee/schema/mcp"
import { Session } from "@coderrupee/schema/session"
import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema, OpenApi } from "effect/http-api"
import { ForbiddenError, InvalidRequestError, ServiceUnavailableError } from "../errors"
import { LocationQuery, locationQueryOpenApi } from "./location"
import { Authorization } from "../middleware/authorization"

const AddPayload = Schema.Struct({
  config: Mcp.ServerConfig,
})

export const McpGroup = HttpApiGroup.make("server.mcp")
  .add(
    HttpApiEndpoint.get("mcp.list", "/api/mcp", {
      query: LocationQuery,
      success: Location.response(Schema.Array(Mcp.Server)),
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "v2.mcp.list",
          summary: "List MCP servers",
          description: "Configured MCP servers with their current connection status.",
        }),
      ),
  )
  .add(
    HttpApiEndpoint.get("mcp.resource.catalog", "/api/mcp/resource", {
      query: LocationQuery,
      success: Location.response(Mcp.ResourceCatalog),
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "v2.mcp.resource.catalog",
          summary: "List MCP resources",
          description: "Resources and resource templates offered by the connected MCP servers.",
        }),
      ),
  )
  .add(
    HttpApiEndpoint.get("mcp.resource.read", "/api/mcp/resource/read", {
      query: Schema.Struct({ ...LocationQuery.fields, uri: Schema.String }),
      success: Location.response(Mcp.ResourceContent),
      error: [InvalidRequestError, ServiceUnavailableError],
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "v2.mcp.resource.read",
          summary: "Read MCP resource",
          description: "Read one resource from a connected MCP server, including ui:// app resources.",
        }),
      ),
  )
  .add(
    HttpApiEndpoint.put("mcp.add", "/api/experimental/mcp/:server", {
      params: { server: Schema.String },
      query: LocationQuery,
      payload: AddPayload,
      success: HttpApiSchema.NoContent,
      error: [InvalidRequestError, ServiceUnavailableError],
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "v2.experimental.mcp.add",
          summary: "Add or update MCP server",
          description: "Add or replace one MCP server configuration and connect it.",
        }),
      ),
  )
  .add(
    HttpApiEndpoint.delete("mcp.remove", "/api/experimental/mcp/:server", {
      params: { server: Schema.String },
      query: LocationQuery,
      success: HttpApiSchema.NoContent,
      error: [InvalidRequestError, ServiceUnavailableError],
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "v2.experimental.mcp.remove",
          summary: "Remove MCP server",
          description: "Disconnect and remove one MCP server configuration.",
        }),
      ),
  )
  .add(
    HttpApiEndpoint.post("mcp.connect", "/api/experimental/mcp/:server/connect", {
      params: { server: Schema.String },
      query: LocationQuery,
      success: HttpApiSchema.NoContent,
      error: [InvalidRequestError, ServiceUnavailableError],
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "v2.experimental.mcp.connect",
          summary: "Connect MCP server",
          description: "Connect one configured MCP server.",
        }),
      ),
  )
  .add(
    HttpApiEndpoint.post("mcp.disconnect", "/api/experimental/mcp/:server/disconnect", {
      params: { server: Schema.String },
      query: LocationQuery,
      success: HttpApiSchema.NoContent,
      error: [InvalidRequestError, ServiceUnavailableError],
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "v2.experimental.mcp.disconnect",
          summary: "Disconnect MCP server",
          description: "Disconnect one configured MCP server without removing its configuration.",
        }),
      ),
  )
  .add(
    HttpApiEndpoint.post("mcp.app.call", "/api/experimental/mcp/:server/app/call", {
      params: { server: Schema.String },
      query: LocationQuery,
      payload: Schema.Struct({
        sessionID: Session.ID.annotate({ description: "Session the view is shown in." }),
        name: Schema.String.annotate({ description: "The tool's name on the server." }),
        arguments: Schema.optional(Schema.NullOr(Schema.Record(Schema.String, Schema.Unknown))),
      }),
      success: Location.response(Mcp.AppCallResult),
      error: [ForbiddenError, InvalidRequestError, ServiceUnavailableError],
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.mcp.app.call",
          summary: "Call MCP App tool",
          description:
            "Call a tool of an MCP server for its MCP App's view shown in a Session. Requires the mcp_apps flag.",
        }),
      ),
  )
  .add(
    HttpApiEndpoint.post("mcp.app.resource", "/api/experimental/mcp/:server/app/resource", {
      params: { server: Schema.String },
      query: LocationQuery,
      payload: Schema.Struct({
        sessionID: Session.ID.annotate({ description: "Session the view is shown in." }),
        uri: Schema.String,
      }),
      success: Location.response(Mcp.ResourceContent),
      error: [ForbiddenError, InvalidRequestError, ServiceUnavailableError],
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.mcp.app.resource",
          summary: "Read MCP App resource",
          description:
            "Read a resource of an MCP server for its MCP App's view shown in a Session. Requires the mcp_apps flag.",
        }),
      ),
  )
  // Groups added after makeApi() do not inherit the API-level middleware.
  .middleware(Authorization)
