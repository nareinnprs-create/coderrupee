import { SessionStats } from "@coderrupee/schema/session-stats"
import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, OpenApi } from "effect/unstable/httpapi"
import { InvalidRequestError } from "../errors"

export const StatsGroup = HttpApiGroup.make("server.stats")
  .add(
    HttpApiEndpoint.get("session.stats", "/api/stats", {
      query: Schema.Struct({
        from: Schema.NumberFromString.pipe(Schema.optional),
        to: Schema.NumberFromString.pipe(Schema.optional),
        project: Schema.String.pipe(Schema.optional),
        timezone: Schema.String.pipe(Schema.optional),
        tools: SessionStats.ToolMode.pipe(Schema.optional),
      }),
      success: Schema.Struct({ data: SessionStats.Info }),
      error: InvalidRequestError,
    })
      .annotateMerge(
        OpenApi.annotations({
          identifier: "v2.session.stats",
          summary: "Get session statistics",
          description: "Aggregate local session activity, usage, and tool reliability for a time range.",
        }),
      ),
  )
  .annotateMerge(
    OpenApi.annotations({
      title: "stats",
      description: "Usage statistics routes.",
    }),
  )
