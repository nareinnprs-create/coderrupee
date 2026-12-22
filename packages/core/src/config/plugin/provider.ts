export * as ConfigProviderPlugin from "./provider"

import { define } from "../../plugin/internal"
import { Effect, Option } from "effect"
import { Config } from "../../config"
import { ModelV2 } from "../../model"
import { ModelsDev } from "../../models-dev"

const LOCAL_DISCOVERY_TIMEOUT_MS = 5_000
const DEFAULT_LIMIT = { context: 128_000, output: 8_192 } as const

export const Plugin = define({
  id: "config-provider",
  effect: Effect.fn(function* (ctx) {
    const config = yield* Config.Service
    const modelsDev = Option.getOrUndefined(yield* Effect.serviceOption(ModelsDev.Service))

    yield* ctx.integration.transform(
      Effect.fn(function* (integrations) {
        const files = (yield* config.entries()).filter((entry): entry is Config.Document => entry.type === "document")
        for (const file of files) {
          for (const [id, item] of Object.entries(file.info.providers ?? {})) {
            const integrationID = id
            integrations.update(integrationID, (integration) => {
              integration.name = item.name ?? integration.name
            })
            integrations.method.update({
              integrationID,
              method: { type: "key" },
            })
            if (item.env !== undefined) {
              integrations.method.update({
                integrationID,
                method: { type: "env", names: [...item.env] },
              })
            }
          }
        }
      }),
    )

    yield* ctx.catalog.transform(
      Effect.fn(function* (catalog) {
        const entries = yield* config.entries()
        const files = entries.filter((entry): entry is Config.Document => entry.type === "document")
        const configuredDefault = Config.latest(entries, "model")
        if (configuredDefault !== undefined) {
          const model = ModelV2.parse(configuredDefault)
          catalog.model.default.set(model.providerID, model.modelID)
        } else {
          const freeModel = Config.latest(entries, "freeModel")
          if (typeof freeModel === "object") {
            const model = ModelV2.parse(`${freeModel.provider}/${freeModel.model}`)
            catalog.model.default.set(model.providerID, model.modelID)
          }
        }

        const disabled = new Set(Config.latest(entries, "disabled_providers") ?? [])
        const enabledList = Config.latest(entries, "enabled_providers")
        const enabled = enabledList ? new Set(enabledList) : undefined
        const blocked = (id: string) => disabled.has(id) || (enabled !== undefined && !enabled.has(id))
        const configuredProviders = new Set(files.flatMap((file) => Object.keys(file.info.providers ?? {})))

        // Local model presets come first so explicit `providers` config with the same id wins.
        const local = Config.latest(entries, "localModels")
        const presets = (
          [
            ["ollama", local?.ollama?.url, "Ollama (local)", process.env.OLLAMA_API_KEY],
            ["lmstudio", local?.lmstudio?.url, "LM Studio (local)", process.env.LMSTUDIO_API_KEY],
          ] as const
        ).flatMap(([id, rawURL, name, apiKey]) => (rawURL && !configuredProviders.has(id) ? [{ id, rawURL, name, apiKey }] : []))
        const discovered = yield* Effect.forEach(
          presets,
          (preset) =>
            discoverLocalModels(openAiBaseURL(preset.rawURL), preset.apiKey).pipe(
              Effect.map((models) => ({ preset, models })),
            ),
          { concurrency: "unbounded" },
        )
        for (const { preset, models } of discovered) {
          const url = openAiBaseURL(preset.rawURL)
          catalog.provider.update(preset.id, (provider) => {
            provider.name = preset.name
            provider.api = { type: "aisdk", package: "@ai-sdk/openai-compatible", url, settings: {} }
            provider.integrationID = undefined
            if (blocked(preset.id)) provider.disabled = true
          })
          for (const modelID of models) {
            catalog.model.update(preset.id, modelID, (model) => {
              model.name = modelID
              applyModelDefaults(model)
            })
          }
        }

        for (const file of files) {
          for (const [id, item] of Object.entries(file.info.providers ?? {})) {
            const providerID = id
            catalog.provider.update(providerID, (provider) => {
              if (item.name !== undefined) provider.name = item.name
              if (item.api !== undefined) provider.api = { ...item.api }
              if (item.request !== undefined) {
                Object.assign(provider.request.headers, item.request.headers)
                Object.assign(provider.request.body, item.request.body)
              }
              provider.integrationID = id
              if (blocked(id)) provider.disabled = true
              else if (item.disabled !== undefined) provider.disabled = item.disabled
            })
            for (const [modelID, config] of Object.entries(item.models ?? {})) {
              catalog.model.update(providerID, modelID, (model) => {
                if (config.family !== undefined) model.family = config.family
                if (config.name !== undefined) model.name = config.name
                if (config.api !== undefined) model.api = { ...model.api, ...config.api }
                if (config.capabilities !== undefined) {
                  model.capabilities = {
                    tools: config.capabilities.tools,
                    input: [...config.capabilities.input],
                    output: [...config.capabilities.output],
                  }
                }
                if (config.request !== undefined) {
                  Object.assign(model.request.headers, config.request.headers)
                  Object.assign(model.request.body, config.request.body)
                  if (config.request.variant !== undefined) model.request.variant = config.request.variant
                }
                if (config.variants !== undefined) {
                  for (const variant of config.variants) {
                    let existing = model.variants.find((item) => item.id === variant.id)
                    if (!existing) {
                      existing = {
                        id: variant.id,
                        headers: {},
                        body: {},
                      }
                      model.variants.push(existing)
                    }
                    Object.assign(existing.headers, variant.headers)
                    Object.assign(existing.body, variant.body)
                  }
                }
                if (config.cost !== undefined) {
                  model.cost = (Array.isArray(config.cost) ? config.cost : [config.cost]).map((cost) => ({
                    tier: cost.tier && { ...cost.tier },
                    input: cost.input,
                    output: cost.output,
                    cache: {
                      read: cost.cache?.read ?? 0,
                      write: cost.cache?.write ?? 0,
                    },
                  }))
                }
                if (config.disabled !== undefined) model.enabled = !config.disabled
                if (config.limit !== undefined) model.limit = { ...model.limit, ...config.limit }
                applyModelDefaults(model)
              })
            }
          }
        }

        for (const id of disabled) {
          catalog.provider.update(id, (provider) => {
            provider.disabled = true
          })
        }
        if (enabled) {
          if (modelsDev) {
            const data = yield* modelsDev.get()
            for (const id of Object.keys(data)) {
              if (!enabled.has(id)) {
                catalog.provider.update(id, (provider) => {
                  provider.disabled = true
                })
              }
            }
          }
          for (const record of catalog.provider.list()) {
            if (!enabled.has(record.provider.id)) record.provider.disabled = true
          }
        }
      }),
    )
  }),
})

function applyModelDefaults(model: {
  capabilities: { tools: boolean; input: string[]; output: string[] }
  limit: { context: number; output: number }
}) {
  if (model.capabilities.input.length === 0 && model.capabilities.output.length === 0) {
    model.capabilities = { tools: true, input: ["text"], output: ["text"] }
  }
  if (model.limit.context <= 0) model.limit.context = DEFAULT_LIMIT.context
  if (model.limit.output <= 0) model.limit.output = DEFAULT_LIMIT.output
}

function openAiBaseURL(url: string) {
  const trimmed = url.replace(/\/+$/, "")
  return trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`
}

function discoverLocalModels(baseURL: string, apiKey?: string) {
  return Effect.promise(async () => {
    // Race an explicit timer: AbortSignal.timeout does not reliably abort in-flight Bun fetches on Windows.
    let timer: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<undefined>((resolve) => {
      timer = setTimeout(() => resolve(undefined), LOCAL_DISCOVERY_TIMEOUT_MS)
    })
    const work = (async () => {
      const headers: Record<string, string> = apiKey ? { Authorization: `Bearer ${apiKey}` } : {}
      const response = await fetch(`${baseURL.replace(/\/+$/, "")}/models`, { headers }).catch(() => undefined)
      if (!response?.ok) return [] as string[]
      const body = (await response.json().catch(() => undefined)) as { data?: { id?: unknown }[] } | undefined
      return (body?.data ?? []).flatMap((model) => (typeof model?.id === "string" ? [model.id] : []))
    })().catch(() => [] as string[])
    const result = await Promise.race([work, timeout]).finally(() => clearTimeout(timer))
    return result ?? ([] as string[])
  }).pipe(Effect.catch(() => Effect.succeed([] as string[])))
}
