import type { AgentListOutput, ModelListOutput, ProviderListOutput } from "@coderrupee/client/promise"
import type { Agent, Project, Provider, ProviderListResponse } from "@/runtime/server/types"
import type { Project as CurrentProject } from "@coderrupee/client/promise"
import { unwrap } from "solid-js/store"

export { pathKey as directoryKey, type PathKey as DirectoryKey } from "@/workspaces/path-key"

const providerCatalogs = new WeakMap<
  readonly unknown[],
  WeakMap<readonly unknown[], ProviderListResponse>
>()

type WireProvider = {
  id: string
  canonical?: string
  integrationID?: string
  name: string
  source?: string
  env?: string[]
  disabled?: boolean
  api?: { type?: string; package?: string; url?: string; settings?: Record<string, unknown> }
  request?: { headers?: Record<string, string>; body?: Record<string, unknown> }
  // Legacy payloads (v1 sidecar and older generated clients).
  activation?: string
  package?: string
  settings?: Record<string, unknown>
  headers?: Record<string, string>
  body?: Record<string, unknown>
}

const PROVIDER_SOURCES = new Set(["env", "config", "custom", "api"])

function providerSource(provider: WireProvider): Provider["source"] {
  if (provider.source && PROVIDER_SOURCES.has(provider.source)) return provider.source as Provider["source"]
  if (provider.activation && PROVIDER_SOURCES.has(provider.activation)) return provider.activation as Provider["source"]
  return "custom"
}

type WireModel = {
  id: string
  providerID: string
  family?: string
  name: string
  api?: { id?: string; type?: string; package?: string; url?: string; settings?: Record<string, unknown> }
  capabilities?: {
    tools?: boolean
    input?: string[]
    output?: string[]
    temperature?: boolean
    freeform?: string[]
  }
  request?: { headers?: Record<string, string>; body?: Record<string, unknown>; variant?: string }
  variants?: Array<{
    id: string
    headers?: Record<string, string>
    body?: Record<string, unknown>
    settings?: Record<string, unknown>
  }>
  experimental?: { speed?: { base: string; id: string; faster: boolean } }
  time?: { released?: number }
  cost?: Array<{
    tier?: { type: "context"; size: number }
    input: number
    output: number
    cache?: { read?: number; write?: number }
  }>
  status?: "alpha" | "beta" | "deprecated" | "active"
  enabled?: boolean
  limit?: { context: number; input?: number; output: number }
  // Legacy payloads.
  modelID?: string
  package?: string
  settings?: Record<string, unknown>
  headers?: Record<string, string>
  compatibility?: { reasoningField?: string }
}

function isLegacyAgentList(input: AgentListOutput["data"] | Agent[]): input is Agent[] {
  return input.every((agent) => !("request" in agent))
}

export function normalizeAgentList(input: AgentListOutput["data"] | Agent[]): Agent[] {
  if (isLegacyAgentList(input)) return input

  return input.map((agent) => {
    // The v2 request schema carries headers/body; older payloads (and this server) have no
    // settings, so read it defensively or the whole app shell throws.
    const settings = (agent.request as { settings?: Record<string, unknown> }).settings ?? {}
    return {
      name: agent.id,
      description: agent.description,
      mode: agent.mode,
      hidden: agent.hidden,
      temperature: Number.isFinite(settings.temperature) ? Number(settings.temperature) : undefined,
      topP: Number.isFinite(settings.topP) ? Number(settings.topP) : undefined,
      color: agent.color,
      permission: agent.permissions.map((rule) => ({
        permission: rule.action,
        pattern: rule.resource,
        action: rule.effect,
      })),
      model: agent.model && { providerID: agent.model.providerID, modelID: agent.model.id },
      variant: agent.model?.variant,
      prompt: agent.system,
      options: settings,
      steps: agent.steps,
    }
  })
}

export function normalizeProviderList(
  input: ProviderListOutput["data"] | ProviderListResponse,
  catalog?: ModelListOutput["data"],
  defaultModel?: { providerID: string; id: string } | null,
): ProviderListResponse {
  if (!Array.isArray(input)) return input
  // Client sync replaces whole catalog lists. Track those reads at the caller,
  // not every model field, and share conversions without retaining old lists.
  const providers = unwrap(input) as unknown as readonly WireProvider[]
  const models = unwrap(catalog) as unknown as readonly WireModel[] | undefined
  const cached = !defaultModel && models ? providerCatalogs.get(providers)?.get(models) : undefined

  if (cached) return cached
  const all = new Map<string, Provider>()
  const wireProviders = new Map<string, WireProvider>()

  for (const provider of providers) {
    wireProviders.set(provider.id, provider)
    all.set(provider.id, {
      id: provider.id,
      canonical: provider.canonical,
      integrationID: provider.integrationID,
      name: provider.name,
      source: providerSource(provider),
      env: Array.isArray(provider.env) ? provider.env.filter((name): name is string => typeof name === "string") : [],
      ...(provider.disabled === undefined ? {} : { disabled: provider.disabled }),
      options: provider.api?.settings ?? provider.settings ?? {},
      models: {},
    })
  }

  for (const model of models ?? []) {
    const provider = all.get(model.providerID)

    if (!provider || model.status === "deprecated" || model.enabled === false) continue
    const wire = wireProviders.get(model.providerID)
    const inputs = model.capabilities?.input ?? []
    const outputs = model.capabilities?.output ?? []
    const costs = model.cost ?? []
    const cost = costs.find((item) => item.tier === undefined) ?? costs[0]
    const tiers = costs
      .filter((item) => item.tier !== undefined)
      .map((item) => ({
        input: item.input,
        output: item.output,
        cache: { read: item.cache?.read ?? 0, write: item.cache?.write ?? 0 },
        tier: item.tier!,
      }))
    const released = model.time?.released ?? 0
    const npm =
      model.api?.package ??
      model.package ??
      (wire?.api?.type === "aisdk" ? wire.api.package : undefined) ??
      provider.id
    provider.models[model.id] = {
      id: model.id,
      providerID: model.providerID,
      api: {
        id: model.api?.id ?? model.modelID ?? model.id,
        url: model.api?.url ?? "",
        npm,
      },
      name: model.name,
      family: model.family,
      capabilities: {
        temperature: model.capabilities?.temperature ?? false,
        // Always-on reasoning models may expose no selectable variants yet still stream reasoning via reasoningField;
        // a disabled-only `none` variant does not count as reasoning support.
        reasoning:
          model.compatibility?.reasoningField !== undefined ||
          (model.variants ?? []).some((variant) => variant.id !== "none"),
        attachment: inputs.some((item) => item !== "text"),
        toolcall: model.capabilities?.tools ?? false,
        input: {
          text: inputs.includes("text"),
          audio: inputs.includes("audio"),
          image: inputs.includes("image"),
          video: inputs.includes("video"),
          pdf: inputs.includes("pdf"),
        },
        output: {
          text: outputs.includes("text"),
          audio: outputs.includes("audio"),
          image: outputs.includes("image"),
          video: outputs.includes("video"),
          pdf: outputs.includes("pdf"),
        },
        interleaved: false,
      },
      cost: {
        input: cost?.input ?? 0,
        output: cost?.output ?? 0,
        cache: {
          read: cost?.cache?.read ?? 0,
          write: cost?.cache?.write ?? 0,
        },
        ...(tiers.length > 0 ? { tiers } : {}),
      },
      limit: model.limit ?? { context: 0, output: 0 },
      status: model.status ?? "active",
      options: model.api?.settings ?? model.settings ?? {},
      headers: model.request?.headers ?? model.headers ?? {},
      release_date:
        released === 0 || !Number.isFinite(released) ? "" : new Date(released).toISOString().slice(0, 10),
      variants: Object.fromEntries(
        (model.variants ?? []).map((variant) => [variant.id, variant.settings ?? variant.body ?? {}]),
      ),
      speed: model.experimental?.speed,
    }
  }

  const defaultModelID = (providerID: string) => {
    if (defaultModel?.providerID === providerID) {
      const selected = all.get(providerID)?.models[defaultModel.id]
      if (selected) return defaultModel.id
    }
    return Object.values(all.get(providerID)?.models ?? {})[0]?.id
  }

  const result = {
    all,
    connected: providers.filter((provider) => !provider.disabled).map((provider) => provider.id),
    defaultModel: defaultModel ? { providerID: defaultModel.providerID, modelID: defaultModel.id } : null,
    default: Object.fromEntries(
      providers.flatMap((provider) => {
        const modelID = defaultModelID(provider.id)

        return modelID ? [[provider.id, modelID]] : []
      }),
    ),
  }

  if (!defaultModel && models) {
    const cache = providerCatalogs.get(providers) ?? new WeakMap<readonly unknown[], ProviderListResponse>()
    cache.set(models, result)
    providerCatalogs.set(providers, cache)
  }

  return result
}

export function normalizeProjectInfo(project: Project | CurrentProject): Project {
  const worktree = "canonical" in project ? project.canonical : project.worktree

  return {
    ...project,
    worktree,
    worktrees: "worktrees" in project ? project.worktrees : [{ directory: worktree }],
  }
}

export function updateProjectInfo(project: Project, update: CurrentProject): Project {
  return {
    ...project,
    ...update,
    worktree: update.canonical,
    worktrees: project.worktrees,
  }
}
