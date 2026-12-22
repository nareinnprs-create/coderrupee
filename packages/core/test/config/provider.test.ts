import { describe, expect } from "bun:test"
import { Effect, Schema } from "effect"
import { Catalog } from "@coderrupee/core/catalog"
import { Config } from "@coderrupee/core/config"
import { ConfigProviderPlugin } from "@coderrupee/core/config/plugin/provider"
import { Integration } from "@coderrupee/core/integration"
import { ModelV2 } from "@coderrupee/core/model"
import { PluginV2 } from "@coderrupee/core/plugin"
import { PluginHost } from "@coderrupee/core/plugin/host"
import { ProviderV2 } from "@coderrupee/core/provider"
import { testEffect } from "../lib/effect"
import { PluginTestLayer } from "../plugin/fixture"

const it = testEffect(PluginTestLayer)

const addPlugin = Effect.fn(function* (config: Config.Interface) {
  const plugin = yield* PluginV2.Service
  const host = yield* PluginHost.make(plugin)
  yield* ConfigProviderPlugin.Plugin.effect(host).pipe(Effect.provideService(Config.Service, config))
})

function required<T>(value: T | undefined): T {
  if (value === undefined) throw new Error("Expected value")
  return value
}

function withEnv<A, E, R>(vars: Record<string, string | undefined>, effect: () => Effect.Effect<A, E, R>) {
  return Effect.acquireUseRelease(
    Effect.sync(() => {
      const previous = Object.fromEntries(Object.keys(vars).map((key) => [key, process.env[key]]))
      Object.entries(vars).forEach(([key, value]) => {
        if (value === undefined) delete process.env[key]
        else process.env[key] = value
      })
      return previous
    }),
    effect,
    (previous) =>
      Effect.sync(() =>
        Object.entries(previous).forEach(([key, value]) => {
          if (value === undefined) delete process.env[key]
          else process.env[key] = value
        }),
      ),
  )
}

function request(headers: Record<string, string>, variant?: string) {
  return {
    headers,
    variant,
  }
}

const decode = Schema.decodeUnknownSync(Config.Info)

describe("ConfigProviderPlugin.Plugin", () => {
  it.effect("keeps configured model variant bodies unchanged", () =>
    Effect.gen(function* () {
      const catalog = yield* Catalog.Service
      const providerID = ProviderV2.ID.coderrupee
      const modelID = ModelV2.ID.make("alpha-gpt-next")
      const config = Config.Service.of({
        entries: () =>
          Effect.succeed([
            new Config.Document({
              type: "document",
              info: decode({
                providers: {
                  coderrupee: {
                    api: { type: "aisdk", package: "@ai-sdk/openai", url: "https://coderrupee.test/v1" },
                    models: {
                      "alpha-gpt-next": {
                        variants: [
                          {
                            id: "high",
                            body: {
                              reasoningEffort: "high",
                              reasoningSummary: "auto",
                              include: ["reasoning.encrypted_content"],
                            },
                          },
                        ],
                      },
                    },
                  },
                },
              }),
            }),
          ]),
      })

      yield* addPlugin(config)

      const model = required(yield* catalog.model.get(providerID, modelID))
      expect(model.variants).toMatchObject([
        {
          id: "high",
          body: {
            reasoningEffort: "high",
            reasoningSummary: "auto",
            include: ["reasoning.encrypted_content"],
          },
        },
      ])
    }),
  )

  it.effect("keeps layered model variant bodies unchanged", () =>
    Effect.gen(function* () {
      const catalog = yield* Catalog.Service
      const providerID = ProviderV2.ID.coderrupee
      const modelID = ModelV2.ID.make("alpha-gpt-next")
      const config = Config.Service.of({
        entries: () =>
          Effect.succeed([
            new Config.Document({
              type: "document",
              info: decode({
                providers: {
                  coderrupee: {
                    api: { type: "aisdk", package: "@ai-sdk/openai", url: "https://coderrupee.test/v1" },
                  },
                },
              }),
            }),
            new Config.Document({
              type: "document",
              info: decode({
                providers: {
                  coderrupee: {
                    models: {
                      "alpha-gpt-next": {
                        variants: [{ id: "high", body: { reasoningEffort: "high" } }],
                      },
                    },
                  },
                },
              }),
            }),
          ]),
      })

      yield* addPlugin(config)

      const model = required(yield* catalog.model.get(providerID, modelID))
      expect(model.variants[0]).toMatchObject({
        id: "high",
        body: { reasoningEffort: "high" },
      })
    }),
  )

  it.effect("loads configured providers and applies later model overrides", () =>
    withEnv({ CUSTOM_API_KEY: "secret" }, () =>
      Effect.gen(function* () {
        const catalog = yield* Catalog.Service
        const integrations = yield* Integration.Service
        const providerID = ProviderV2.ID.make("custom")
        const modelID = ModelV2.ID.make("chat")
        const config = Config.Service.of({
          entries: () =>
            Effect.succeed([
              new Config.Document({
                type: "document",
                info: decode({
                  model: "custom/first",
                  providers: {
                    custom: {
                      name: "Configured",
                      env: ["CUSTOM_API_KEY"],
                      api: { type: "native", settings: {} },
                      request: request({ first: "first", shared: "first" }),
                      models: {
                        chat: {
                          name: "First",
                          capabilities: { tools: true, input: ["text"], output: ["text"] },
                          disabled: true,
                          limit: { context: 100, output: 50 },
                          cost: { input: 1, output: 2 },
                          request: request({ first: "first", shared: "first" }, "retained"),
                          variants: [
                            {
                              id: "fast",
                              headers: { first: "first", shared: "first" },
                            },
                          ],
                        },
                      },
                    },
                  },
                }),
              }),
              new Config.Document({
                type: "document",
                info: decode({
                  model: "custom/default",
                  providers: {
                    custom: {
                      api: { type: "aisdk", package: "custom-sdk", url: "https://example.test" },
                      request: request({ last: "last", shared: "last" }),
                      models: {
                        default: {
                          name: "Default",
                        },
                        chat: {
                          api: { id: "api-chat" },
                          name: "Last",
                          limit: { output: 75 },
                          request: request({ last: "last", shared: "last" }),
                          variants: [
                            {
                              id: "fast",
                              headers: { last: "last", shared: "last" },
                            },
                            {
                              id: "slow",
                              headers: { slow: "slow" },
                            },
                          ],
                        },
                      },
                    },
                  },
                }),
              }),
              new Config.Document({
                type: "document",
                info: decode({
                  providers: {
                    custom: { name: "Renamed" },
                  },
                }),
              }),
            ]),
        })

        yield* addPlugin(config)

        const provider = required(yield* catalog.provider.get(providerID))
        const model = required(yield* catalog.model.get(providerID, modelID))
        expect((yield* catalog.model.default())?.id).toBe(ModelV2.ID.make("default"))
        expect(provider.name).toBe("Renamed")
        expect((yield* integrations.get(Integration.ID.make("custom")))?.methods).toContainEqual({
          type: "env",
          names: ["CUSTOM_API_KEY"],
        })
        expect((yield* integrations.get(Integration.ID.make("custom")))?.name).toBe("Renamed")
        expect(provider.disabled).toBeUndefined()
        expect(provider.api).toEqual({ type: "aisdk", package: "custom-sdk", url: "https://example.test" })
        expect(provider.request.headers).toEqual({ first: "first", shared: "last", last: "last" })
        expect(model.api.id).toBe(ModelV2.ID.make("api-chat"))
        expect(model.name).toBe("Last")
        expect(model.capabilities).toEqual({ tools: true, input: ["text"], output: ["text"] })
        expect(model.enabled).toBe(false)
        expect(model.limit).toEqual({ context: 100, output: 75 })
        expect(model.cost).toEqual([{ input: 1, output: 2, cache: { read: 0, write: 0 }, tier: undefined }])
        expect(model.request.headers).toEqual({ first: "first", shared: "last", last: "last" })
        expect(model.request.variant).toBe("retained")
        expect(model.variants.map((variant) => variant.id)).toEqual([
          ModelV2.VariantID.make("fast"),
          ModelV2.VariantID.make("slow"),
        ])
        expect(model.variants[0]?.headers).toEqual({ first: "first", shared: "last", last: "last" })
        expect(model.variants[1]?.headers).toEqual({ slow: "slow" })
      }),
    ),
  )

  it.effect("defaults custom provider models and registers a key integration", () =>
    Effect.gen(function* () {
      const catalog = yield* Catalog.Service
      const integrations = yield* Integration.Service
      const providerID = ProviderV2.ID.make("custom")
      const modelID = ModelV2.ID.make("chat")
      const config = Config.Service.of({
        entries: () =>
          Effect.succeed([
            new Config.Document({
              type: "document",
              info: decode({
                model: "custom/chat",
                providers: {
                  custom: {
                    name: "Custom",
                    api: {
                      type: "aisdk",
                      package: "@ai-sdk/openai-compatible",
                      url: "https://custom.test/v1",
                      settings: { apiKey: "secret" },
                    },
                    models: { chat: {} },
                  },
                },
              }),
            }),
          ]),
      })

      yield* addPlugin(config)

      const integration = required(yield* integrations.get(Integration.ID.make("custom")))
      expect(integration.name).toBe("Custom")
      expect(integration.methods).toContainEqual({ type: "key" })
      const provider = required(yield* catalog.provider.get(providerID))
      expect(provider.integrationID).toBe(Integration.ID.make("custom"))
      expect(provider.api).toMatchObject({
        type: "aisdk",
        package: "@ai-sdk/openai-compatible",
        url: "https://custom.test/v1",
        settings: { apiKey: "secret" },
      })
      expect((yield* catalog.provider.available()).map((item) => item.id)).toContain(providerID)
      expect((yield* catalog.model.available()).map((item) => item.id)).toContain(modelID)
      const model = required(yield* catalog.model.get(providerID, modelID))
      expect(model.limit).toEqual({ context: 128_000, output: 8_192 })
      expect(model.capabilities).toEqual({ tools: true, input: ["text"], output: ["text"] })
      expect(model.cost).toEqual([])
      const fallback = required(yield* catalog.model.default())
      expect(fallback.providerID).toBe(providerID)
      expect(fallback.id).toBe(modelID)
    }),
  )

  it.effect("hides providers disabled by disabled_providers or excluded by enabled_providers", () =>
    Effect.gen(function* () {
      const catalog = yield* Catalog.Service
      const config = Config.Service.of({
        entries: () =>
          Effect.succeed([
            new Config.Document({
              type: "document",
              info: decode({
                disabled_providers: ["blocked"],
                enabled_providers: ["allowed"],
                providers: {
                  blocked: {
                    api: { type: "aisdk", package: "@ai-sdk/openai-compatible", settings: { apiKey: "secret" } },
                    models: { chat: {} },
                  },
                  excluded: {
                    api: { type: "aisdk", package: "@ai-sdk/openai-compatible", settings: { apiKey: "secret" } },
                    models: { chat: {} },
                  },
                  allowed: {
                    api: { type: "aisdk", package: "@ai-sdk/openai-compatible", settings: { apiKey: "secret" } },
                    models: { chat: {} },
                  },
                },
              }),
            }),
          ]),
      })

      yield* addPlugin(config)

      expect(required(yield* catalog.provider.get(ProviderV2.ID.make("blocked"))).disabled).toBe(true)
      expect(required(yield* catalog.provider.get(ProviderV2.ID.make("excluded"))).disabled).toBe(true)
      expect(required(yield* catalog.provider.get(ProviderV2.ID.make("allowed"))).disabled).toBeUndefined()
      expect((yield* catalog.provider.available()).map((item) => item.id)).toEqual([ProviderV2.ID.make("allowed")])
      expect((yield* catalog.model.available()).map((item) => item.providerID)).toEqual([
        ProviderV2.ID.make("allowed"),
      ])
    }),
  )

  it.effect("registers configured local model presets without an integration", () =>
    Effect.gen(function* () {
      const catalog = yield* Catalog.Service
      const config = Config.Service.of({
        entries: () =>
          Effect.succeed([
            new Config.Document({
              type: "document",
              info: decode({
                localModels: { ollama: { url: "http://127.0.0.1:1" } },
              }),
            }),
          ]),
      })

      yield* addPlugin(config)

      const provider = required(yield* catalog.provider.get(ProviderV2.ID.make("ollama")))
      expect(provider.name).toBe("Ollama (local)")
      expect(provider.integrationID).toBeUndefined()
      expect(provider.api).toEqual({
        type: "aisdk",
        package: "@ai-sdk/openai-compatible",
        url: "http://127.0.0.1:1/v1",
        settings: {},
      })
      expect((yield* catalog.provider.available()).map((item) => item.id)).toContain(ProviderV2.ID.make("ollama"))
    }),
  )

  it.effect("reloads configured providers when the catalog reloads", () =>
    Effect.gen(function* () {
      const catalog = yield* Catalog.Service
      let document = new Config.Document({
        type: "document",
        info: decode({
          providers: {
            first: {
              api: { type: "aisdk", package: "@ai-sdk/openai-compatible", settings: { apiKey: "secret" } },
              models: { chat: {} },
            },
          },
        }),
      })
      const config = Config.Service.of({ entries: () => Effect.succeed([document]) })

      yield* addPlugin(config)
      expect(yield* catalog.provider.get(ProviderV2.ID.make("first"))).toBeDefined()

      document = new Config.Document({
        type: "document",
        info: decode({
          providers: {
            second: {
              api: { type: "aisdk", package: "@ai-sdk/openai-compatible", settings: { apiKey: "secret" } },
              models: { chat: {} },
            },
          },
        }),
      })
      yield* catalog.reload()
      expect(yield* catalog.provider.get(ProviderV2.ID.make("first"))).toBeUndefined()
      expect(yield* catalog.provider.get(ProviderV2.ID.make("second"))).toBeDefined()
    }),
  )
})
