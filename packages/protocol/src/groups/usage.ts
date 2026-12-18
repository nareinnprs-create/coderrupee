import { Location } from "@coderrupee/schema/location"
import { UsageLimits } from "@coderrupee/schema/usage-limits"
import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, OpenApi } from "effect/http-api"
import { LocationQuery, locationQueryOpenApi } from "./location"

/**
 * Local builds have no Console workspace budgets, so limits answer null and the client renders its
 * signed-out state. Local cost budgets (`budget.sessionMaxUsd` / `budget.projectMaxUsd`) are session
 * and project guards enforced by the session processor, not workspace usage limits: they have no
 * Console workspace, no monthly per-member scope, and no usage URL to report. A hosted workspace can
 * fill in `UsageLimits.Info` without changing the client contract.
 */
export const UsageGroup = HttpApiGroup.make("server.usage")
  .add(
    HttpApiEndpoint.get("usage.limits", "/api/experimental/usage/limits", {
      query: LocationQuery,
      success: Location.response(Schema.NullOr(UsageLimits.Info)),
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
