import { Plugin } from "@coderrupee/schema/plugin"
import { Location } from "@coderrupee/schema/location"
import { Schema, SchemaGetter } from "effect"
import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema, OpenApi } from "effect/http-api"
import { InvalidRequestError, ServiceUnavailableError } from "../errors"
import { LocationQuery, locationQueryOpenApi } from "./location"

const BooleanFromString = Schema.Literals(["true", "false"]).pipe(
  Schema.decodeTo(Schema.Boolean, {
    decode: SchemaGetter.transform((value) => value === "true"),
    encode: SchemaGetter.transform((value): "true" | "false" => (value ? "true" : "false")),
  }),
)

const ListQuery = Schema.Struct({
  ...LocationQuery.fields,
  builtin: Schema.optional(BooleanFromString),
})

const GuiQuery = Schema.Struct({
  ...LocationQuery.fields,
  id: Plugin.ID,
  include: Schema.optional(Schema.Literal("files")),
  revision: Schema.optional(Schema.String),
})

const CheckPayload = Schema.Struct({
  target: Schema.optional(Schema.String),
})

const UpdatePayload = Schema.Struct({
  targets: Schema.Array(Schema.String),
})

export const PluginGroup = HttpApiGroup.make("server.plugin")
  .add(
    HttpApiEndpoint.get("plugin.list", "/api/plugin", {
      query: ListQuery,
      success: Location.response(Schema.Array(Plugin.Info)),
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "v2.plugin.list",
          summary: "List plugins",
          description: "List builtin, local and package plugins for the requested location with their load state.",
        }),
      ),
  )
  .add(
    HttpApiEndpoint.get("plugin.gui", "/api/plugin/gui", {
      query: GuiQuery,
      success: Location.response(Plugin.GuiBundle),
      error: InvalidRequestError,
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "v2.plugin.gui",
          summary: "Read plugin GUI bundle",
          description: "Read the prebuilt GUI bundle exported by a package or local plugin.",
        }),
      ),
  )
  .add(
    HttpApiEndpoint.post("plugin.check", "/api/plugin/check", {
      query: LocationQuery,
      payload: CheckPayload,
      success: Location.response(Schema.Array(Plugin.Info)),
      error: InvalidRequestError,
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "v2.plugin.check",
          summary: "Check plugin updates",
          description: "Check package plugins for newer published versions and report their status.",
        }),
      ),
  )
  .add(
    HttpApiEndpoint.post("plugin.update", "/api/plugin/update", {
      query: LocationQuery,
      payload: UpdatePayload,
      success: HttpApiSchema.NoContent,
      error: [InvalidRequestError, ServiceUnavailableError],
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "v2.plugin.update",
          summary: "Update plugin packages",
          description: "Install the latest version of the requested package plugins.",
        }),
      ),
  )
  .annotateMerge(
    OpenApi.annotations({
      title: "plugins",
      description: "Plugin inventory, GUI bundle and update routes.",
    }),
  )
