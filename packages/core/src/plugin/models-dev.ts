import { define } from "./internal"
import type { ModelV2Info as SdkModelV2Info } from "@coderrupee/sdk/v2/types"
import { Effect, Option, Stream } from "effect"
import { Config } from "../config"
import { EventV2 } from "../event"
import { InstallationChannel } from "../installation/version"
import { Integration } from "../integration"
import { ModelsDev } from "../models-dev"
import { ModelV2 } from "../model"
import { ProviderV2 } from "../provider"

type ModelV2Info = Omit<SdkModelV2Info, "experimental"> & { experimental?: { speed?: ModelV2.Speed } }

function released(date: string) {
  const time = Date.parse(date)
  return Number.isFinite(time) ? time : 0
}

function cost(input: ModelsDev.Model["cost"]): ModelV2Info["cost"] {
  const base = {
    input: input?.input ?? 0,
    output: input?.output ?? 0,
    cache: {
      read: input?.cache_read ?? 0,
      write: input?.cache_write ?? 0,
    },
  }
  return [
    base,
    ...(input?.tiers?.map((item) => ({
      tier: item.tier,
      input: item.input,
      output: item.output,
      cache: {
        read: item.cache_read ?? 0,
        write: item.cache_write ?? 0,
      },
    })) ?? []),
    ...(input?.context_over_200k
      ? [
          {
            tier: {
              type: "context" as const,
              size: 200_000,
            },
            input: input.context_over_200k.input,
            output: input.context_over_200k.output,
            cache: {
              read: input.context_over_200k.cache_read ?? 0,
              write: input.context_over_200k.cache_write ?? 0,
            },
          },
        ]
      : []),
  ]
}

function mergeCost(base: ModelV2Info["cost"], override: ModelsDev.Model["cost"] | undefined) {
  if (!override) return base
  const next = cost(override)
  const [baseDefault, ...baseTiers] = base
  const [nextDefault, ...nextTiers] = next
  const tierKey = (item: ModelV2Info["cost"][number]) => `${item.tier?.type ?? "base"}:${item.tier?.size ?? 0}`
  const merge = (left: ModelV2Info["cost"][number], right: ModelV2Info["cost"][number]) => ({
    ...left,
    ...right,
    tier: right.tier ?? left.tier,
    cache: { ...left.cache, ...right.cache },
  })
  const tiers = new Map(baseTiers.map((item) => [tierKey(item), item]))
  for (const item of nextTiers) {
    const current = tiers.get(tierKey(item))
    tiers.set(tierKey(item), current ? merge(current, item) : item)
  }
  return [merge(baseDefault ?? { input: 0, output: 0, cache: { read: 0, write: 0 } }, nextDefault), ...tiers.values()]
}

function modeName(model: ModelsDev.Model, mode: string) {
  return `${model.name} ${mode.charAt(0).toUpperCase()}${mode.slice(1)}`
}

type Mode = NonNullable<NonNullable<ModelsDev.Model["experimental"]>["modes"]>[string]

function modeRequest(options: Mode) {
  return options.provider ?? { body: options.body, headers: options.headers }
}

function tierRequest(packageName: string | undefined, tier: string) {
  if (packageName?.includes("anthropic") && tier === "fast") return { body: { speed: "fast" } }
  if (packageName?.includes("amazon-bedrock") && tier !== "priority" && tier !== "flex")
    return { body: { additionalModelRequestFields: { service_tier: tier } } }
  return { body: { service_tier: tier } }
}

// Upstream's model_speeds flag: env overrides win, then experimental.model_speeds, then the build channel default.
function modelSpeedsEnabled(entries: readonly Config.Entry[]) {
  const env = new Map(
    (process.env.CODERRUPEE_FLAGS ?? process.env.OPENCODE_FLAGS ?? "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .map((item): [string, boolean] => (item.startsWith("-") ? [item.slice(1), false] : [item, true])),
  )
  const all = env.get("all") === true
  const override = env.get("model_speeds") ?? (all ? true : undefined)
  if (override !== undefined) return override
  const experimental = Config.latest(entries, "experimental") as
    | { readonly model_speeds?: boolean; readonly all_flags?: boolean; readonly flags?: Record<string, boolean> }
    | undefined
  const configured = experimental?.model_speeds ?? experimental?.flags?.model_speeds
  if (configured !== undefined) return configured
  if (experimental?.all_flags === true) return true
  return InstallationChannel === "local" || InstallationChannel === "dev"
}

function applyModel(
  draft: ModelV2Info,
  model: ModelsDev.Model,
  provider: Pick<ModelsDev.Provider, "npm" | "api">,
  input: {
    readonly name?: string
    readonly cost?: ModelV2Info["cost"]
    readonly request?: { readonly body?: Record<string, unknown>; readonly headers?: Record<string, string> }
    readonly speed?: ModelV2.Speed
  } = {},
) {
  draft.name = input.name ?? model.name
  if (input.speed) draft.experimental = { speed: input.speed }
  else delete draft.experimental
  draft.family = model.family
  const pkg = model.provider?.npm ?? provider.npm
  const url = model.provider?.api ?? provider.api
  draft.api = pkg
    ? {
        id: model.id,
        type: "aisdk",
        package: pkg,
        url,
      }
    : {
        id: model.id,
        type: "native",
        url,
        settings: {},
      }
  draft.capabilities = {
    tools: model.tool_call,
    input: [...(model.modalities?.input ?? [])],
    output: [...(model.modalities?.output ?? [])],
  }
  draft.variants = []
  draft.time.released = released(model.release_date)
  draft.cost = input.cost ?? cost(model.cost)
  draft.status = model.status ?? "active"
  draft.enabled = true
  draft.limit = {
    context: model.limit.context,
    input: model.limit.input,
    output: model.limit.output,
  }
  Object.assign(draft.request.headers, input.request?.headers ?? {})
  Object.assign(draft.request.body, input.request?.body ?? {})
}

export const ModelsDevPlugin = define({
  id: "models-dev",
  effect: Effect.fn(function* (ctx) {
    const modelsDev = yield* ModelsDev.Service
    const events = yield* EventV2.Service
    yield* ctx.integration.transform(
      Effect.fn(function* (integrations) {
        const data = yield* modelsDev.get()
        for (const item of Object.values(data)) {
          const integrationID = item.id === "opencode" ? "coderrupee" : item.id
          const name = item.id === "opencode" ? "CoderRupee" : item.id === "opencode-go" ? "CoderRupee Go" : item.name
          integrations.update(integrationID, (integration) => {
            integration.name = name
          })
          // GitHub Copilot authenticates through its OAuth device flow; a bare API key cannot work.
          if (item.id !== "github-copilot") {
            integrations.method.update({
              integrationID,
              method: { type: "key" },
            })
          }
          const env =
            item.id === "github-copilot"
              ? ["COPILOT_GITHUB_TOKEN"]
              : item.id === "opencode" || item.id === "opencode-go"
                ? ["CODERRUPEE_API_KEY"]
                : [...item.env]
          if (env.length > 0) {
            integrations.method.update({
              integrationID,
              method: { type: "env", names: env },
            })
          }
        }
      }),
    )
    yield* ctx.catalog.transform(
      Effect.fn(function* (catalog) {
        const data = yield* modelsDev.get()
        const config = Option.getOrUndefined(yield* Effect.serviceOption(Config.Service))
        const speeds = modelSpeedsEnabled(config ? yield* config.entries() : [])
        for (const item of Object.values(data)) {
          const providerID = ProviderV2.ID.make(item.id)
          const name = item.id === "opencode" ? "CoderRupee" : item.id === "opencode-go" ? "CoderRupee Go" : item.name
          catalog.provider.update(providerID, (provider) => {
            provider.name = name
            provider.integrationID = Integration.ID.make(item.id === "opencode" ? "coderrupee" : item.id)
            provider.api = item.npm
              ? {
                  type: "aisdk",
                  package: item.npm,
                  url: item.api,
                }
              : {
                  type: "native",
                  url: item.api,
                  settings: {},
                }
          })

          const ids = new Set(Object.values(item.models).map((model) => model.id))
          for (const model of Object.values(item.models)) {
            const baseCost = cost(model.cost)
            const baseID = ModelV2.ID.make(model.id)
            catalog.model.update(providerID, model.id, (draft) =>
              applyModel(draft as unknown as ModelV2Info, model, item, { cost: baseCost }),
            )
            const modes = Object.entries(model.experimental?.modes ?? {})
            const tiers = speeds
              ? [...new Set(model.capabilities?.service_tier ?? [])].sort(
                  (a, b) => ModelV2.speedTierRank(a) - ModelV2.speedTierRank(b),
                )
              : []
            for (const tier of tiers) {
              // "priority" is the tier people know as fast.
              const name = tier === "priority" && !tiers.includes("fast") ? "fast" : tier
              const speedID = `${model.id}-${name}`
              if (ids.has(speedID)) continue
              const mode = modes.find(([key, options]) => (options.service_tier ?? key) === tier)?.[1]
              catalog.model.update(providerID, speedID, (draft) =>
                applyModel(draft as unknown as ModelV2Info, model, item, {
                  name: modeName(model, name),
                  cost: mergeCost(baseCost, mode?.cost),
                  request: tierRequest(model.provider?.npm ?? item.npm, tier),
                  speed: ModelV2.speedForTier(baseID, name, tier),
                }),
              )
            }
            for (const [mode, options] of modes) {
              if (tiers.includes(options.service_tier ?? mode)) continue
              const speed = speeds ? ModelV2.speedForMode(baseID, mode) : undefined
              catalog.model.update(providerID, `${model.id}-${mode}`, (draft) =>
                applyModel(draft as unknown as ModelV2Info, model, item, {
                  name: modeName(model, mode),
                  cost: mergeCost(baseCost, options.cost),
                  request: modeRequest(options),
                  ...(speed ? { speed } : {}),
                }),
              )
            }
          }
        }
      }),
    )
    yield* events.subscribe(ModelsDev.Event.Refreshed).pipe(
      Stream.runForEach(() => ctx.integration.reload().pipe(Effect.andThen(ctx.catalog.reload()))),
      Effect.forkScoped({ startImmediately: true }),
    )
  }),
})
