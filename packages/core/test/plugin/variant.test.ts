import { describe, expect } from "bun:test"
import { Catalog } from "@coderrupee/core/catalog"
import { AppNodeBuilder } from "@coderrupee/core/effect/app-node-builder"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { Location } from "@coderrupee/core/location"
import { ModelV2 } from "@coderrupee/core/model"
import { VariantPlugin } from "@coderrupee/core/plugin/variant"
import { ProviderV2 } from "@coderrupee/core/provider"
import { AbsolutePath } from "@coderrupee/core/schema"
import { Effect, Layer } from "effect"
import { location } from "../fixture/location"
import { testEffect } from "../lib/effect"
import { catalogHost, host } from "./host"

const locationLayer = Layer.succeed(
  Location.Service,
  Location.Service.of(location({ directory: AbsolutePath.make(import.meta.dir) })),
)
const it = testEffect(AppNodeBuilder.build(Catalog.node, [[Location.node, locationLayer]]))

describe("VariantPlugin", () => {
  it.effect("adds GLM 5.2 variants after catalog sources", () =>
    Effect.gen(function* () {
      const service = yield* Catalog.Service
      yield* service.transform((catalog) => {
        catalog.provider.update(ProviderV2.ID.coderrupee, (provider) => {
          provider.api = { type: "aisdk", package: "@ai-sdk/openai-compatible" }
        })
        catalog.model.update(ProviderV2.ID.coderrupee, ModelV2.ID.make("glm-5.2"), (model) => {
          model.api = {
            id: ModelV2.ID.make("glm-5.2"),
            type: "aisdk",
            package: "@ai-sdk/openai-compatible",
          }
        })
      })
      yield* VariantPlugin.Plugin.effect(host({ catalog: catalogHost(service) }))

      expect((yield* service.model.get(ProviderV2.ID.coderrupee, ModelV2.ID.make("glm-5.2")))?.variants).toEqual([
        expect.objectContaining({ id: "high", body: { reasoning_effort: "high" } }),
        expect.objectContaining({ id: "max", body: { reasoning_effort: "max" } }),
      ])
    }),
  )

  it.effect("adds the persistent variant to OpenAI Responses models that support it", () =>
    Effect.gen(function* () {
      const service = yield* Catalog.Service
      yield* service.transform((catalog) => {
        catalog.model.update(ProviderV2.ID.openai, ModelV2.ID.make("gpt-6.3-astra"), (model) => {
          model.api = { id: ModelV2.ID.make("gpt-6.3-astra"), type: "aisdk", package: "@ai-sdk/openai" }
        })
        catalog.model.update(ProviderV2.ID.openai, ModelV2.ID.make("gpt-5"), (model) => {
          model.api = { id: ModelV2.ID.make("gpt-5"), type: "aisdk", package: "@ai-sdk/openai" }
        })
      })
      yield* VariantPlugin.Plugin.effect(host({ catalog: catalogHost(service) }))

      expect(
        (yield* service.model.get(ProviderV2.ID.openai, ModelV2.ID.make("gpt-6.3-astra")))?.variants,
      ).toEqual([
        {
          id: ModelV2.VariantID.make("persistent"),
          headers: {},
          body: { reasoning: { effort: "disabled", summary: "auto" }, include: ["reasoning.encrypted_content"] },
        },
      ])
      expect((yield* service.model.get(ProviderV2.ID.openai, ModelV2.ID.make("gpt-5")))?.variants).toEqual([])
    }),
  )

  it.effect("keeps explicit variants over generated defaults", () =>
    Effect.gen(function* () {
      const service = yield* Catalog.Service
      yield* service.transform((catalog) => {
        catalog.model.update(ProviderV2.ID.coderrupee, ModelV2.ID.make("glm-5.2"), (model) => {
          model.api = {
            id: ModelV2.ID.make("glm-5.2"),
            type: "aisdk",
            package: "@ai-sdk/openai-compatible",
          }
          model.variants = [{ id: ModelV2.VariantID.make("high"), headers: { custom: "true" }, body: {} }]
        })
      })
      yield* VariantPlugin.Plugin.effect(host({ catalog: catalogHost(service) }))

      expect((yield* service.model.get(ProviderV2.ID.coderrupee, ModelV2.ID.make("glm-5.2")))?.variants).toEqual([
        expect.objectContaining({ id: "high", headers: { custom: "true" } }),
        expect.objectContaining({ id: "max", body: { reasoning_effort: "max" } }),
      ])
    }),
  )
})
