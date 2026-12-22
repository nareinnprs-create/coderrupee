import { InstanceStore } from "@/project/instance-store"
import { Provider } from "@/provider/provider"
import { Location } from "@coderrupee/core/location"
import { Model as ModelSchema } from "@coderrupee/schema/model"
import { response } from "@coderrupee/server/location"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { ServerApi as Api } from "../api"

const modalities = (value: { text: boolean; audio: boolean; image: boolean; video: boolean; pdf: boolean }) => {
  const out: string[] = []
  if (value.text) out.push("text")
  if (value.audio) out.push("audio")
  if (value.image) out.push("image")
  if (value.video) out.push("video")
  if (value.pdf) out.push("pdf")
  return out.length ? out : ["text"]
}

const toModelInfo = (model: any) => ({
  id: model.id,
  providerID: model.providerID,
  name: model.name,
  api: {
    id: ModelSchema.ID.make(model.api?.id ?? model.id),
    type: "aisdk" as const,
    package: model.api?.npm ?? "@ai-sdk/openai-compatible",
    settings: {},
  },
  capabilities: {
    tools: model.capabilities.toolcall,
    input: modalities(model.capabilities.input),
    output: modalities(model.capabilities.output),
    temperature: model.capabilities.temperature,
  },
  request: { headers: {}, body: {} },
  variants: [],
  ...(model.experimental ? { experimental: model.experimental } : {}),
  time: { released: 0 },
  cost: [],
  status: "active" as const,
  enabled: true,
  limit: {
    context: Math.max(1, Math.round(model.limit.context)),
    output: Math.max(1, Math.round(model.limit.output)),
  },
})

// The v2 model list is served from the runtime providers so configured providers' models appear
// with their real ids and limits. The catalog-only handler did not include them.
export const modelV2Handlers = HttpApiBuilder.group(Api, "server.model", (handlers) => {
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
    .handle("model.list", () =>
      response(
        at(
          Effect.flatMap(Provider.Service, (providers) =>
            Effect.map(providers.list(), (all) =>
              Object.values(all).flatMap((provider) =>
                Object.values(provider.models).map((model) => toModelInfo(model)),
              ),
            ),
          ),
        ),
      ),
    )
    .handle("model.default", () =>
      response(
        at(
          Effect.flatMap(Provider.Service, (providers) =>
            Effect.map(providers.list(), (all) => {
              const provider = Object.values(all)[0]
              const model = provider ? Object.values(provider.models)[0] : undefined
              return model ? toModelInfo(model) : null
            }),
          ),
        ),
      ),
    )
})
