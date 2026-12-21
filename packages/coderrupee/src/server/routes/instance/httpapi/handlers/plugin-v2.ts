import { Npm } from "@coderrupee/core/npm"
import { NpmConfig } from "@coderrupee/core/npm-config"
import { Global } from "@coderrupee/core/global"
import { EventV2 } from "@coderrupee/core/event"
import { Location } from "@coderrupee/core/location"
import { Plugin } from "@coderrupee/schema/plugin"
import { InvalidRequestError } from "@coderrupee/protocol/errors"
import { InstanceStore } from "@/project/instance-store"
import { Plugin as PluginService } from "@/plugin"
import { parsePluginSpecifier, pluginSource } from "@/plugin/shared"
import { errorMessage } from "@/util/error"
import { Effect } from "effect"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import { response } from "@coderrupee/server/location"
import path from "node:path"
import { ServerApi as Api } from "../api"

const checkLatest = (pkg: string) =>
  Effect.gen(function* () {
    const registry = yield* NpmConfig.registry(Global.Path.cache)
    return yield* Effect.tryPromise({
      try: async () => {
        const response = await fetch(`${registry}/${encodeURIComponent(pkg)}/latest`, {
          signal: AbortSignal.timeout(10_000),
        })
        if (!response.ok) return undefined
        const body = (await response.json()) as { version?: unknown }
        return typeof body.version === "string" ? body.version : undefined
      },
      catch: () => undefined,
    }).pipe(Effect.orElseSucceed(() => undefined))
  })

export const pluginV2Handlers = HttpApiBuilder.group(Api, "server.plugin", (handlers) =>
  Effect.gen(function* () {
    const plugins = yield* PluginService.Service
    const npm = yield* Npm.Service
    const events = yield* EventV2.Service
    const instances = yield* InstanceStore.Service

    const at = <A, E>(effect: Effect.Effect<A, E>) =>
      Effect.gen(function* () {
        const location = yield* Location.Service
        return yield* instances.provide({ directory: location.directory }, effect)
      })

    const list = Effect.fn("PluginHttpApi.list")(function* (input?: { readonly builtin?: boolean }) {
      const items = yield* at(plugins.inventory())
      if (input?.builtin === true) return items.filter((item) => item.source.type === "builtin")
      if (input?.builtin === false) return items.filter((item) => item.source.type !== "builtin")
      return items
    })

    return handlers
      .handle("plugin.list", (ctx) => response(list({ builtin: ctx.query.builtin })))
      .handle("plugin.gui", (ctx) =>
        response(
          at(plugins.gui(ctx.query.id)).pipe(
            Effect.flatMap((bundle) =>
              bundle
                ? Effect.succeed(bundle)
                : Effect.fail(
                    new InvalidRequestError({
                      message: `Plugin GUI not found: ${ctx.query.id}`,
                      field: "id",
                    }),
                  ),
            ),
          ),
        ),
      )
      .handle("plugin.check", (ctx) =>
        response(
          Effect.gen(function* () {
            const items = yield* list()
            return yield* Effect.forEach(
              items,
              (item) => {
                if (item.source.type !== "package") return Effect.succeed(item)
                const target = item.source.target
                if (ctx.payload.target !== undefined && target !== ctx.payload.target) return Effect.succeed(item)
                const pkg = parsePluginSpecifier(target).pkg
                return checkLatest(pkg).pipe(
                  Effect.map((latest) => {
                    if (!latest || item.source.type !== "package" || item.source.version === latest) return item
                    return Plugin.Info.make({
                      ...item,
                      source: { ...item.source, outdated: true as const },
                    })
                  }),
                )
              },
              { concurrency: 4 },
            )
          }),
        ),
      )
      .handle("plugin.update", (ctx) =>
        Effect.gen(function* () {
          for (const target of ctx.payload.targets) {
            if (pluginSource(target) === "file") {
              return yield* new InvalidRequestError({ message: `Cannot update local plugin: ${target}`, field: "targets" })
            }
            const parsed = parsePluginSpecifier(target)
            const version =
              parsed.version === "" || parsed.version === "*" || parsed.version === "latest" ? "latest" : parsed.version
            const dir = path.join(Global.Path.cache, "packages", Npm.sanitize(`${parsed.pkg}@${version}`))
            yield* npm.install(dir, { add: [{ name: parsed.pkg, version }] }).pipe(
              Effect.mapError((error) => new InvalidRequestError({ message: errorMessage(error), field: "targets" })),
            )
          }
          yield* events.publish(Plugin.Event.Updated, {}).pipe(Effect.ignore)
          return HttpApiSchema.NoContent.make()
        }),
      )
  }),
)
