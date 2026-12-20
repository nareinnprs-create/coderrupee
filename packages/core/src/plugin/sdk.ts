export * as SdkPlugins from "./sdk"

import type { Plugin } from "@coderrupee/plugin/effect/plugin"
import { Context, Effect, Layer, PubSub, Ref, Stream } from "effect"
import { makeGlobalNode } from "../effect/app-node"

export interface Interface {
  /** Holds the plugins an embedder contributes, until a Location loader applies them. */
  readonly register: (plugin: Plugin) => Effect.Effect<void>
  readonly all: () => Effect.Effect<ReadonlyArray<Plugin>>
  readonly changes: Stream.Stream<Plugin>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/SdkPlugins") {}

export const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const plugins = yield* Ref.make<ReadonlyMap<string, Plugin>>(new Map())
    const changes = yield* PubSub.unbounded<Plugin>()
    yield* Effect.addFinalizer(() => PubSub.shutdown(changes))
    return Service.of({
      register: (plugin) =>
        Effect.gen(function* () {
          yield* Ref.update(plugins, (current) => new Map(current).set(plugin.id, plugin))
          yield* PubSub.publish(changes, plugin)
        }),
      all: () => Ref.get(plugins).pipe(Effect.map((current) => Array.from(current.values()))),
      changes: Stream.fromPubSub(changes),
    })
  }),
)

export const node = makeGlobalNode({ service: Service, layer, deps: [] })
