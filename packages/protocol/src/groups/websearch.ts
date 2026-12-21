import { WebSearch } from "@coderrupee/schema/websearch"
import { Location } from "@coderrupee/schema/location"
import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, OpenApi } from "effect/http-api"
import { InvalidRequestError, ServiceUnavailableError } from "../errors"
import { LocationQuery, locationQueryOpenApi } from "./location"

export const WebSearchGroup = HttpApiGroup.make("server.websearch")
  .add(
    HttpApiEndpoint.get("websearch.providers", "/api/websearch/provider", {
      query: LocationQuery,
      success: Location.response(Schema.Array(WebSearch.Provider)),
      error: ServiceUnavailableError,
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "v2.websearch.providers",
          summary: "List web search providers",
          description: "List the web search providers available to the local websearch tool.",
        }),
      ),
  )
  .add(
    HttpApiEndpoint.post("websearch.query", "/api/websearch", {
      query: LocationQuery,
      payload: WebSearch.Input,
      success: Location.response(WebSearch.Response),
      error: [InvalidRequestError, ServiceUnavailableError],
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "v2.websearch.query",
          summary: "Search the web",
          description: "Run a web search through the local websearch tool's provider.",
        }),
      ),
  )
  .annotateMerge(
    OpenApi.annotations({
      title: "websearch",
      description: "Local web search provider and query routes.",
    }),
  )
