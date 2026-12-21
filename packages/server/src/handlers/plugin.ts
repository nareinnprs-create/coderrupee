import { PluginRegistry } from "@coderrupee/core/plugin/registry"
import { InvalidRequestError } from "@coderrupee/protocol/errors"
import { Effect } from "effect"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import { Api } from "../api"
import { response } from "../location"

export const PluginHandler = HttpApiBuilder.group(Api, "server.plugin", (handlers) =>
  handlers
    .handle("plugin.list", (ctx) =>
      response(Effect.flatMap(PluginRegistry.Service, (registry) => registry.list({ builtin: ctx.query.builtin }))),
    )
    .handle("plugin.gui", (ctx) =>
      response(
        Effect.flatMap(PluginRegistry.Service, (registry) =>
          registry.gui(ctx.query.id).pipe(
            Effect.catchTag("PluginRegistry.GuiNotFoundError", (error) =>
              Effect.fail(new InvalidRequestError({ message: error.message })),
            ),
          ),
        ),
      ),
    )
    .handle("plugin.check", (ctx) =>
      response(Effect.flatMap(PluginRegistry.Service, (registry) => registry.check({ target: ctx.payload.target }))),
    )
    .handle("plugin.update", (ctx) =>
      Effect.gen(function* () {
        yield* Effect.flatMap(PluginRegistry.Service, (registry) =>
          registry.update({ targets: ctx.payload.targets }).pipe(
            Effect.catchTag("PluginRegistry.UpdateError", (error) =>
              Effect.fail(new InvalidRequestError({ message: error.message })),
            ),
          ),
        )
        return HttpApiSchema.NoContent.make()
      }),
    ),
)
