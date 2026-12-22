import { describe, expect } from "bun:test"
import { Effect } from "effect"
import { Catalog } from "@coderrupee/core/catalog"
import { Integration } from "@coderrupee/core/integration"
import { ModelV2 } from "@coderrupee/core/model"
import { PluginV2 } from "@coderrupee/core/plugin"
import { PluginHost } from "@coderrupee/core/plugin/host"
import { LiteLLMPlugin } from "@coderrupee/core/plugin/provider/litellm"
import { ProviderV2 } from "@coderrupee/core/provider"
import { testEffect } from "../lib/effect"
import { PluginTestLayer } from "./fixture"

const it = testEffect(PluginTestLayer)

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

describe("LiteLLMPlugin", () => {
  it.effect("registers key and env methods and enriches models from /v1/model/info", () =>
    Effect.gen(function* () {
      const server = Bun.serve({
        port: 0,
        fetch: (request) => {
          const url = new URL(request.url)
          if (url.pathname !== "/v1/model/info") return new Response("not found", { status: 404 })
          if (request.headers.get("authorization") !== "Bearer litellm-key") {
            return new Response("unauthorized", { status: 401 })
          }
          return Response.json({
            data: [
              {
                model_name: "gpt-4o",
                model_info: {
                  mode: "chat",
                  max_input_tokens: 128_000,
                  max_output_tokens: 16_384,
                  input_cost_per_token: 0.0000025,
                  output_cost_per_token: 0.00001,
                  supports_function_calling: true,
                  supports_vision: true,
                },
              },
              { model_name: "embed", model_info: { mode: "embedding" } },
            ],
          })
        },
      })
      return yield* withEnv({ LITELLM_BASE_URL: server.url.origin, LITELLM_API_KEY: "litellm-key" }, () =>
        Effect.gen(function* () {
          const plugin = yield* PluginV2.Service
          const catalog = yield* Catalog.Service
          const integrations = yield* Integration.Service
          yield* LiteLLMPlugin.effect(yield* PluginHost.make(plugin))

          expect((yield* integrations.get(Integration.ID.make("litellm")))?.methods).toEqual([
            { type: "key", label: "LiteLLM API key" },
            { type: "env", names: ["LITELLM_API_KEY", "LITELLM_PROXY_API_KEY"] },
          ])
          const provider = yield* catalog.provider.get(ProviderV2.ID.make("litellm"))
          expect(provider).toMatchObject({
            name: "LiteLLM",
            integrationID: "litellm",
            api: { type: "aisdk", package: "@ai-sdk/openai-compatible", url: `${server.url.origin}/v1` },
          })
          expect(yield* catalog.model.get(ProviderV2.ID.make("litellm"), ModelV2.ID.make("gpt-4o"))).toMatchObject({
            name: "gpt-4o",
            api: { id: "gpt-4o", type: "aisdk", package: "@ai-sdk/openai-compatible" },
            capabilities: { tools: true, input: ["text", "image"], output: ["text"] },
            limit: { context: 128_000, output: 16_384 },
            cost: [{ input: 2.5, output: 10, cache: { read: 0, write: 0 } }],
          })
          expect(yield* catalog.model.get(ProviderV2.ID.make("litellm"), ModelV2.ID.make("embed"))).toBeUndefined()
        }).pipe(Effect.ensuring(Effect.sync(() => server.stop(true)))),
      )
    }),
  )
})
