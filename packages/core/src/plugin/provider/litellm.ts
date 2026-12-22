import { Effect, Option, Schema } from "effect"
import { Config } from "../../config"
import { Integration } from "../../integration"
import { ModelsDev } from "../../models-dev"
import { ModelV2 } from "../../model"
import { ProviderV2 } from "../../provider"
import { define } from "../internal"

const ENV = ["LITELLM_API_KEY", "LITELLM_PROXY_API_KEY"]

const ModelInfo = Schema.Struct({
  model_name: Schema.String,
  model_info: Schema.optional(
    Schema.Struct({
      mode: Schema.optional(Schema.String),
      max_input_tokens: Schema.optional(Schema.NullOr(Schema.Number)),
      max_output_tokens: Schema.optional(Schema.NullOr(Schema.Number)),
      input_cost_per_token: Schema.optional(Schema.NullOr(Schema.Number)),
      output_cost_per_token: Schema.optional(Schema.NullOr(Schema.Number)),
      cache_read_input_token_cost: Schema.optional(Schema.NullOr(Schema.Number)),
      cache_creation_input_token_cost: Schema.optional(Schema.NullOr(Schema.Number)),
      supports_function_calling: Schema.optional(Schema.NullOr(Schema.Boolean)),
      supports_vision: Schema.optional(Schema.NullOr(Schema.Boolean)),
      supports_reasoning: Schema.optional(Schema.NullOr(Schema.Boolean)),
    }),
  ),
})
const ModelInfoResponse = Schema.Struct({ data: Schema.Array(ModelInfo) })
type LiteLLMModel = Schema.Schema.Type<typeof ModelInfo>

function normalizeBaseURL(value: string | undefined) {
  if (!value) return undefined
  const trimmed = value.trim().replace(/\/+$/, "")
  if (!trimmed) return undefined
  return /\/v1$/.test(trimmed) ? trimmed : `${trimmed}/v1`
}

function envBaseURL() {
  return normalizeBaseURL(process.env.LITELLM_BASE_URL ?? process.env.LITELLM_PROXY_URL)
}

function envKey() {
  return ENV.map((name) => process.env[name]).find(Boolean)
}

function providerConfig(entries: readonly Config.Entry[], providerID: string) {
  for (const entry of entries) {
    if (entry.type !== "document") continue
    const providers = entry.info.providers as Record<string, Record<string, any>> | undefined
    const item = providers?.[providerID]
    if (item) return item
  }
}

function flagEnabled(entries: readonly Config.Entry[]) {
  const experimental = Config.latest(entries, "experimental") as Record<string, unknown> | undefined
  return experimental?.litellm_gateways === true
}

function gatewayIDs(entries: readonly Config.Entry[]) {
  const ids = new Set<string>(["litellm"])
  if (!flagEnabled(entries)) return [...ids]
  for (const entry of entries) {
    if (entry.type !== "document") continue
    const providers = entry.info.providers as Record<string, Record<string, any>> | undefined
    for (const [id, item] of Object.entries(providers ?? {})) {
      if (item?.canonical === "litellm") ids.add(id)
    }
  }
  return [...ids]
}

function discover(baseURL: string, key: string | undefined) {
  return Effect.tryPromise({
    try: async () => {
      const response = await fetch(`${baseURL}/model/info`, {
        headers: {
          Accept: "application/json",
          ...(key ? { Authorization: `Bearer ${key}` } : {}),
        },
        signal: AbortSignal.timeout(2_000),
      })
      if (!response.ok) return []
      return Schema.decodeUnknownSync(ModelInfoResponse)(await response.json()).data
    },
    catch: () => [],
  }).pipe(Effect.catch(() => Effect.succeed([] as LiteLLMModel[])))
}

function modelCost(info: NonNullable<LiteLLMModel["model_info"]>) {
  const million = (value: number | null | undefined) => (typeof value === "number" ? value * 1_000_000 : 0)
  return [
    {
      input: million(info.input_cost_per_token),
      output: million(info.output_cost_per_token),
      cache: {
        read: million(info.cache_read_input_token_cost),
        write: million(info.cache_creation_input_token_cost),
      },
    },
  ]
}

function applyLiteLLMModel(
  catalog: any,
  providerID: ProviderV2.ID,
  model: LiteLLMModel,
  modelsDev: Record<string, ModelsDev.Provider> | undefined,
) {
  const info = model.model_info ?? {}
  if (info.mode && info.mode !== "chat") return
  const known = modelsDev
    ? Object.values(modelsDev)
        .map((provider) => provider.models[model.model_name])
        .find(Boolean)
    : undefined
  catalog.model.update(providerID, model.model_name, (draft: ModelV2.MutableInfo) => {
    draft.name = known?.name ?? model.model_name
    draft.api = {
      id: ModelV2.ID.make(model.model_name),
      type: "aisdk",
      package: "@ai-sdk/openai-compatible",
    }
    draft.capabilities = {
      tools: info.supports_function_calling ?? known?.tool_call ?? true,
      input: info.supports_vision ? ["text", "image"] : [...(known?.modalities?.input ?? ["text"])],
      output: [...(known?.modalities?.output ?? ["text"])],
    }
    draft.family = known?.family ? ModelV2.Family.make(known.family) : undefined
    draft.cost = known?.cost
      ? [
          {
            input: known.cost.input ?? 0,
            output: known.cost.output ?? 0,
            cache: { read: known.cost.cache_read ?? 0, write: known.cost.cache_write ?? 0 },
          },
        ]
      : modelCost(info)
    draft.limit = {
      context: info.max_input_tokens ?? known?.limit?.context ?? 0,
      output: info.max_output_tokens ?? known?.limit?.output ?? 0,
    }
    draft.status = "active"
    draft.enabled = true
    draft.time.released = Date.parse(known?.release_date ?? "") || 0
  })
}

export const LiteLLMPlugin = define({
  id: "litellm",
  effect: Effect.fn(function* (ctx) {
    const config = Option.getOrUndefined(yield* Effect.serviceOption(Config.Service))
    const modelsDev = Option.getOrUndefined(yield* Effect.serviceOption(ModelsDev.Service))
    yield* ctx.integration.transform((draft) => {
      draft.update("litellm", (integration) => {
        integration.name = "LiteLLM"
      })
      draft.method.update({
        integrationID: "litellm",
        method: { type: "key", label: "LiteLLM API key" },
      })
      draft.method.update({
        integrationID: "litellm",
        method: { type: "env", names: [...ENV] },
      })
    })
    yield* ctx.catalog.transform(
      Effect.fn(function* (catalog) {
        const entries = config ? yield* config.entries() : []
        const data = modelsDev ? yield* modelsDev.get() : undefined
        for (const id of gatewayIDs(entries)) {
          const integrationID = Integration.ID.make(id)
          const configured = providerConfig(entries, id)
          const connection = yield* ctx.integration.connection.active(id)
          const credential = connection
            ? yield* ctx.integration.connection.resolve(connection).pipe(Effect.catch(() => Effect.succeed(undefined)))
            : undefined
          const key =
            credential?.type === "key"
              ? credential.key
              : credential?.type === "oauth"
                ? credential.access
                : id === "litellm"
                  ? envKey()
                  : undefined
          const baseURL =
            normalizeBaseURL(
              configured?.settings?.baseURL ??
                configured?.api?.url ??
                configured?.request?.body?.baseURL ??
                (id === "litellm" ? envBaseURL() : undefined),
            ) ?? (id === "litellm" ? envBaseURL() : undefined)
          const providerID = ProviderV2.ID.make(id)
          catalog.provider.update(providerID, (provider) => {
            provider.name = id === "litellm" ? "LiteLLM" : (configured?.name ?? id)
            provider.integrationID = integrationID
            if (baseURL) provider.api = { type: "aisdk", package: "@ai-sdk/openai-compatible", url: baseURL }
          })
          if (!baseURL) continue
          const models = yield* discover(baseURL, key)
          for (const model of models) applyLiteLLMModel(catalog, providerID, model, data)
        }
      }),
    )
  }),
})
