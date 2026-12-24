import path from "path"
import { describe, expect } from "bun:test"
import { Effect, Layer } from "effect"
import { Catalog } from "@coderrupee/core/catalog"
import { Config } from "@coderrupee/core/config"
import { Integration } from "@coderrupee/core/integration"
import { AppNodeBuilder } from "@coderrupee/core/effect/app-node-builder"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { EventV2 } from "@coderrupee/core/event"
import { Flag } from "@coderrupee/core/flag/flag"
import { Location } from "@coderrupee/core/location"
import { ModelV2 } from "@coderrupee/core/model"
import { ModelsDev } from "@coderrupee/core/models-dev"
import { ModelsDevPlugin } from "@coderrupee/core/plugin/models-dev"
import { ProviderV2 } from "@coderrupee/core/provider"
import { AbsolutePath } from "@coderrupee/core/schema"
import { location } from "../fixture/location"
import { testEffect } from "../lib/effect"
import { catalogHost, host, integrationHost } from "./host"

const locationLayer = Layer.succeed(
  Location.Service,
  Location.Service.of(location({ directory: AbsolutePath.make(import.meta.dir) })),
)
const layer = AppNodeBuilder.build(LayerNode.group([Catalog.node, Integration.node, EventV2.node]), [
  [Location.node, locationLayer],
])
const it = testEffect(layer)

describe("ModelsDevPlugin", () => {
  it.effect("projects models.dev modes as separate models instead of variants", () =>
    Effect.gen(function* () {
      const integrations = yield* Integration.Service
      const catalog = yield* Catalog.Service
      const models = ModelsDev.Service.of({
        get: () =>
          Effect.succeed({
            acme: {
              id: "acme",
              name: "Acme",
              env: [],
              npm: "@ai-sdk/openai-compatible",
              api: "https://api.acme.test/v1",
              models: {
                "gpt-5.4": {
                  id: "gpt-5.4",
                  name: "GPT-5.4",
                  family: "gpt",
                  release_date: "2026-01-01",
                  attachment: false,
                  reasoning: true,
                  temperature: true,
                  tool_call: true,
                  cost: {
                    input: 2.5,
                    output: 15,
                    tiers: [
                      {
                        tier: { type: "context", size: 272_000 },
                        input: 3,
                        output: 18,
                        cache_read: 0.25,
                      },
                    ],
                    context_over_200k: { input: 5, output: 22.5, cache_read: 0.5 },
                  },
                  limit: { context: 1_050_000, input: 922_000, output: 128_000 },
                  experimental: {
                    modes: {
                      fast: {
                        cost: { input: 5, output: 30, cache_read: 0.5 },
                        provider: {
                          headers: { "x-mode": "fast" },
                          body: { service_tier: "priority" },
                        },
                      },
                    },
                  },
                },
              },
            },
          } satisfies Record<string, ModelsDev.Provider>),
        refresh: () => Effect.void,
      })

      yield* ModelsDevPlugin.effect(
        host({
          catalog: catalogHost(catalog),
          integration: integrationHost(integrations),
        }),
      ).pipe(Effect.provideService(ModelsDev.Service, models))

      const providerID = ProviderV2.ID.make("acme")
      const base = yield* catalog.model.get(providerID, ModelV2.ID.make("gpt-5.4"))
      const fast = yield* catalog.model.get(providerID, ModelV2.ID.make("gpt-5.4-fast"))

      expect(base?.variants).toEqual([])
      expect(base?.request.body).toEqual({})
      expect(fast).toMatchObject({
        id: "gpt-5.4-fast",
        providerID: "acme",
        name: "GPT-5.4 Fast",
        api: { id: "gpt-5.4" },
        request: {
          headers: { "x-mode": "fast" },
          body: { service_tier: "priority" },
        },
        variants: [],
      })
      expect(fast?.cost).toEqual([
        { input: 5, output: 30, cache: { read: 0.5, write: 0 } },
        {
          tier: { type: "context", size: 272_000 },
          input: 3,
          output: 18,
          cache: { read: 0.25, write: 0 },
        },
        {
          tier: { type: "context", size: 200_000 },
          input: 5,
          output: 22.5,
          cache: { read: 0.5, write: 0 },
        },
      ])
    }),
  )

  it.effect("lists models.dev service tiers as speeds of the base model", () =>
    Effect.gen(function* () {
      const integrations = yield* Integration.Service
      const catalog = yield* Catalog.Service
      const models = ModelsDev.Service.of({
        get: () =>
          Effect.succeed({
            acme: {
              id: "acme",
              name: "Acme",
              env: [],
              npm: "@ai-sdk/openai-compatible",
              api: "https://api.acme.test/v1",
              models: {
                "gpt-5.4": {
                  id: "gpt-5.4",
                  name: "GPT-5.4",
                  family: "gpt",
                  release_date: "2026-01-01",
                  attachment: false,
                  reasoning: true,
                  temperature: true,
                  tool_call: true,
                  capabilities: { service_tier: ["ultrafast", "standby", "priority", "flex"] },
                  limit: { context: 128_000, output: 16_000 },
                  experimental: {
                    modes: {
                      fast: {
                        service_tier: "priority",
                        cost: { input: 5, output: 30 },
                        provider: { body: { service_tier: "priority" }, headers: { "x-old": "1" } },
                      },
                      pro: { provider: { body: { reasoning: { mode: "pro" } } } },
                    },
                  },
                },
              },
            },
          } satisfies Record<string, ModelsDev.Provider>),
        refresh: () => Effect.void,
      })

      yield* ModelsDevPlugin.effect(
        host({
          catalog: catalogHost(catalog),
          integration: integrationHost(integrations),
        }),
      ).pipe(Effect.provideService(ModelsDev.Service, models))

      const providerID = ProviderV2.ID.make("acme")
      const model = (id: string) => catalog.model.get(providerID, ModelV2.ID.make(id))
      expect((yield* model("gpt-5.4"))?.experimental).toBeUndefined()
      const baseID = ModelV2.ID.make("gpt-5.4")
      expect((yield* model("gpt-5.4-flex"))?.experimental).toEqual({
        speed: { base: baseID, id: "flex", faster: false },
      })
      expect(yield* model("gpt-5.4-fast")).toMatchObject({
        name: "GPT-5.4 Fast",
        experimental: { speed: { base: baseID, id: "fast", faster: true } },
        request: { body: { service_tier: "priority" } },
        cost: [{ input: 5, output: 30, cache: { read: 0, write: 0 } }],
      })
      expect((yield* model("gpt-5.4-ultrafast"))?.experimental?.speed).toEqual({
        base: baseID,
        id: "ultrafast",
        faster: true,
      })
      expect((yield* model("gpt-5.4-standby"))?.experimental?.speed).toEqual({
        base: baseID,
        id: "standby",
        faster: false,
      })
      expect((yield* model("gpt-5.4-pro"))?.experimental).toBeUndefined()
    }),
  )

  it.effect("model_speeds can disable listing service tiers", () =>
    Effect.gen(function* () {
      const integrations = yield* Integration.Service
      const catalog = yield* Catalog.Service
      const models = ModelsDev.Service.of({
        get: () =>
          Effect.succeed({
            acme: {
              id: "acme",
              name: "Acme",
              env: [],
              npm: "@ai-sdk/openai-compatible",
              api: "https://api.acme.test/v1",
              models: {
                "gpt-5.4": {
                  id: "gpt-5.4",
                  name: "GPT-5.4",
                  release_date: "2026-01-01",
                  attachment: false,
                  reasoning: false,
                  temperature: true,
                  tool_call: true,
                  capabilities: { service_tier: ["flex"] },
                  limit: { context: 128_000, output: 16_000 },
                },
              },
            },
          } satisfies Record<string, ModelsDev.Provider>),
        refresh: () => Effect.void,
      })
      const document = {
        type: "document" as const,
        info: { experimental: { model_speeds: false } },
      } as unknown as Config.Entry

      yield* ModelsDevPlugin.effect(
        host({
          catalog: catalogHost(catalog),
          integration: integrationHost(integrations),
        }),
      ).pipe(
        Effect.provideService(ModelsDev.Service, models),
        Effect.provideService(Config.Service, Config.Service.of({ entries: () => Effect.succeed([document]) })),
      )

      const providerID = ProviderV2.ID.make("acme")
      expect(yield* catalog.model.get(providerID, ModelV2.ID.make("gpt-5.4-flex"))).toBeUndefined()
    }),
  )

  it.effect("maps the opencode provider to the coderrupee console integration", () =>
    Effect.gen(function* () {
      const integrations = yield* Integration.Service
      const catalog = yield* Catalog.Service
      const models = ModelsDev.Service.of({
        get: () =>
          Effect.succeed({
            opencode: {
              id: "opencode",
              name: "OpenCode",
              env: ["OPENCODE_API_KEY"],
              npm: "@ai-sdk/openai-compatible",
              api: "https://opencode.ai/inference/openai/v1",
              models: {},
            },
            "opencode-go": {
              id: "opencode-go",
              name: "OpenCode Go",
              env: ["OPENCODE_API_KEY"],
              npm: "@ai-sdk/openai-compatible",
              api: "https://opencode.ai/inference/go/openai/v1",
              models: {},
            },
          } satisfies Record<string, ModelsDev.Provider>),
        refresh: () => Effect.void,
      })

      yield* ModelsDevPlugin.effect(
        host({
          catalog: catalogHost(catalog),
          integration: integrationHost(integrations),
        }),
      ).pipe(Effect.provideService(ModelsDev.Service, models))

      expect(yield* integrations.get(Integration.ID.make("opencode"))).toBeUndefined()
      const consoleIntegration = yield* integrations.get(Integration.ID.make("coderrupee"))
      expect(consoleIntegration?.name).toBe("CoderRupee")
      expect(consoleIntegration?.methods).toEqual([
        { type: "key" },
        { type: "env", names: ["CODERRUPEE_API_KEY"] },
      ])
      const provider = yield* catalog.provider.get(ProviderV2.ID.opencode)
      expect(provider?.integrationID).toBe(Integration.ID.make("coderrupee"))
      expect(provider?.name).toBe("CoderRupee")
      const goIntegration = yield* integrations.get(Integration.ID.make("opencode-go"))
      expect(goIntegration?.name).toBe("CoderRupee Go")
      const goProvider = yield* catalog.provider.get(ProviderV2.ID.make("opencode-go"))
      expect(goProvider?.name).toBe("CoderRupee Go")
    }),
  )

  it.effect("falls back to provider-level npm and api when a model omits them", () =>
    Effect.gen(function* () {
      const integrations = yield* Integration.Service
      const catalog = yield* Catalog.Service
      const models = ModelsDev.Service.of({
        get: () =>
          Effect.succeed({
            opencode: {
              id: "opencode",
              name: "OpenCode",
              env: ["OPENCODE_API_KEY"],
              npm: "@ai-sdk/openai-compatible",
              api: "https://opencode.ai/inference/openai/v1",
              models: {
                "deepseek-v4.1-flash-free": {
                  id: "deepseek-v4.1-flash-free",
                  name: "DeepSeek V4.1 Flash Free",
                  release_date: "2026-01-01",
                  attachment: false,
                  reasoning: true,
                  temperature: true,
                  tool_call: true,
                  provider: { api: "https://opencode.ai/inference/openai/v1" },
                  limit: { context: 200_000, output: 32_000 },
                },
                "override-model": {
                  id: "override-model",
                  name: "Override",
                  release_date: "2026-01-01",
                  attachment: false,
                  reasoning: false,
                  temperature: true,
                  tool_call: true,
                  provider: { npm: "@ai-sdk/anthropic", api: "https://override.example/v1" },
                  limit: { context: 100_000, output: 8_000 },
                },
              },
            },
          } satisfies Record<string, ModelsDev.Provider>),
        refresh: () => Effect.void,
      })

      yield* ModelsDevPlugin.effect(
        host({ catalog: catalogHost(catalog), integration: integrationHost(integrations) }),
      ).pipe(Effect.provideService(ModelsDev.Service, models))

      const providerID = ProviderV2.ID.make("opencode")
      expect(yield* catalog.model.get(providerID, ModelV2.ID.make("deepseek-v4.1-flash-free"))).toMatchObject({
        api: {
          id: "deepseek-v4.1-flash-free",
          type: "aisdk",
          package: "@ai-sdk/openai-compatible",
          url: "https://opencode.ai/inference/openai/v1",
        },
      })
      expect(yield* catalog.model.get(providerID, ModelV2.ID.make("override-model"))).toMatchObject({
        api: {
          type: "aisdk",
          package: "@ai-sdk/anthropic",
          url: "https://override.example/v1",
        },
      })
    }),
  )

  it.effect("registers key methods for providers with environment variables", () =>
    Effect.acquireUseRelease(
      Effect.sync(() => {
        const previous = {
          path: Flag.CODERRUPEE_MODELS_PATH,
          disabled: Flag.CODERRUPEE_DISABLE_MODELS_FETCH,
        }
        Flag.CODERRUPEE_MODELS_PATH = path.join(import.meta.dir, "fixtures", "models-dev.json")
        Flag.CODERRUPEE_DISABLE_MODELS_FETCH = true
        return previous
      }),
      () =>
        Effect.gen(function* () {
          const integrations = yield* Integration.Service
          const catalog = yield* Catalog.Service
          yield* ModelsDevPlugin.effect(
            host({
              catalog: catalogHost(catalog),
              integration: integrationHost(integrations),
            }),
          )
          expect(yield* integrations.list()).toEqual([
            new Integration.Info({
              id: Integration.ID.make("acme"),
              name: "Acme",
              methods: [
                { type: "key" },
                {
                  type: "env",
                  names: ["ACME_API_KEY"],
                },
              ],
              connections: [],
            }),
            new Integration.Info({
              id: Integration.ID.make("local"),
              name: "Local",
              methods: [{ type: "key" }],
              connections: [],
            }),
          ])
        }).pipe(Effect.provide(AppNodeBuilder.build(ModelsDev.node))),
      (previous) =>
        Effect.sync(() => {
          Flag.CODERRUPEE_MODELS_PATH = previous.path
          Flag.CODERRUPEE_DISABLE_MODELS_FETCH = previous.disabled
        }),
    ),
  )
})
