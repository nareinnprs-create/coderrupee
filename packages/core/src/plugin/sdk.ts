export * as SdkPlugins from "./sdk.js"

import type { Plugin } from "@coderrupee/plugin/v2/effect"
import { Context, Effect, Layer, Ref } from "effect"
import { makeGlobalNode } from "../effect/app-node"

export interface Interface {
  /** Holds the plugins an embedder contributes, until a Location loader applies them. */
  readonly register: (plugin: Plugin) => Effect.Effect<void>
  readonly all: () => Effect.Effect<ReadonlyArray<Plugin>>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/SdkPlugins") {}

export const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const plugins = yield* Ref.make<ReadonlyArray<Plugin>>([])
    return Service.of({
      register: (plugin) => Ref.update(plugins, (current) => [...current, plugin]),
      all: () => Ref.get(plugins),
    })
  }),
)

// shortcut: no Location loader consumes the store yet, so registered plugins are not auto-loaded, until that loader returns
export const node = makeGlobalNode({ service: Service, layer, deps: [] })
