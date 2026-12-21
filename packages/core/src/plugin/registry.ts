export * as PluginRegistry from "./registry"

import { Plugin } from "@coderrupee/schema/plugin"
import { Context, Effect, Layer, Schema } from "effect"
import { makeGlobalNode } from "../effect/app-node"

export class GuiNotFoundError extends Schema.TaggedError<GuiNotFoundError>()("PluginRegistry.GuiNotFoundError", {
  id: Schema.String,
  message: Schema.String,
}) {}

export class UpdateError extends Schema.TaggedError<UpdateError>()("PluginRegistry.UpdateError", {
  message: Schema.String,
}) {}

export interface Interface {
  readonly list: (input?: { readonly builtin?: boolean }) => Effect.Effect<ReadonlyArray<Plugin.Info>>
  readonly gui: (id: Plugin.ID) => Effect.Effect<Plugin.GuiBundle, GuiNotFoundError>
  readonly check: (input?: { readonly target?: string }) => Effect.Effect<ReadonlyArray<Plugin.Info>>
  readonly update: (input: { readonly targets: ReadonlyArray<string> }) => Effect.Effect<void, UpdateError>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/v2/PluginRegistry") {}

const layer = Layer.succeed(
  Service,
  Service.of({
    list: () => Effect.succeed([]),
    gui: (id) => Effect.fail(new GuiNotFoundError({ id, message: `Plugin GUI not found: ${id}` })),
    check: () => Effect.succeed([]),
    update: () => Effect.fail(new UpdateError({ message: "Plugin updates are not available" })),
  }),
)

export const node = makeGlobalNode({ service: Service, layer, deps: [] })
