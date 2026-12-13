import { Location } from "@coderrupee/schema/location"
import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, OpenApi } from "effect/http-api"
import { LocationQuery, locationQueryOpenApi } from "./location"

/**
 * Local builds have no workspace budgets, so limits answer null (the client renders its signed-out
 * state). A hosted workspace can fill this in without changing the client contract.
 */
export const UsageGroup = HttpApiGroup.make("server.usage")
  .add(
    HttpApiEndpoint.get("usage.limits", "/api/experimental/usage/limits", {
      query: LocationQuery,
      success: Location.response(Schema.Null),
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "v2.usage.limits",
          summary: "Get usage limits",
          description: "Workspace usage budgets for the requested location, or null when none apply.",
        }),
      ),
  )
  .annotateMerge(
    OpenApi.annotations({
      title: "usage",
      description: "Workspace usage routes.",
    }),
  )
