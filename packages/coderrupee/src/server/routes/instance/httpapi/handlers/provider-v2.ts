import { InstanceStore } from "@/project/instance-store"
import { Provider } from "@/provider/provider"
import { Location } from "@coderrupee/core/location"
import { ProviderNotFoundError } from "@coderrupee/protocol/errors"
import { Provider as ProviderSchema } from "@coderrupee/schema/provider"
import { response } from "@coderrupee/server/location"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { ServerApi as Api } from "../api"

const toInfo = (info: Provider.Info): ProviderSchema.Info => {
  const models = Object.values(info.models)
  const pkg = models.find((model) => model.api?.npm)?.api?.npm ?? "@ai-sdk/openai-compatible"
  return {
    id: info.id,
    name: info.name,
    // Provider options can hold non-JSON values (custom fetch), so only the package is exposed.
    api: { type: "aisdk", package: pkg },
    request: { headers: {}, body: {} },
  }
}

// The v2 provider list is served from the runtime providers, which merge the catalog with the
// user's configured providers and their credentials. The catalog-only handler omitted custom
// providers, so the desktop UI could not offer their models.
export const providerV2Handlers = HttpApiBuilder.group(Api, "server.provider", (handlers) => {
  const at = <A, E>(effect: Effect.Effect<A, E, Provider.Service>) =>
    Effect.gen(function* () {
      const location = yield* Location.Service
      const instances = yield* InstanceStore.Service
      return yield* instances.provide(
        { directory: location.directory },
        Effect.flatMap(Provider.Service, () => effect),
      )
    })

  return handlers
    .handle("provider.list", () =>
      response(
        at(
          Effect.flatMap(Provider.Service, (providers) =>
            Effect.map(providers.list(), (all) => Object.values(all).map(toInfo)),
          ),
        ),
      ),
    )
    .handle("provider.get", (ctx) =>
      response(
        at(
          Effect.flatMap(Provider.Service, (providers) =>
            Effect.flatMap(providers.list(), (all) => {
              const info = all[ctx.params.providerID]
              if (!info)
                return Effect.fail(
                  new ProviderNotFoundError({
                    providerID: ctx.params.providerID,
                    message: `Provider not found: ${ctx.params.providerID}`,
                  }),
                )
              return Effect.succeed(toInfo(info))
            }),
          ),
        ),
      ),
    )
})
