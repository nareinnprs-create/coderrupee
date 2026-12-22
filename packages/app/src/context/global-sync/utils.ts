import type {
  AgentListOutput,
  ModelDefaultOutput,
  ModelListOutput,
  ProviderListOutput,
} from "@coderrupee/client/promise"
import type {
  Agent,
  PermissionRequest,
  PermissionV2Request,
  Project,
  Provider,
  ProviderListResponse,
} from "@coderrupee/sdk/v2/client"
import type { Project as CurrentProject, PermissionRequest as WirePermissionRequest } from "@coderrupee/client/promise"
import { NormalizedProviderListResponse } from "@coderrupee/session-ui/context"
export { pathKey as directoryKey, type PathKey as DirectoryKey } from "@/utils/path-key"

export const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

export function normalizeAgentList(input: AgentListOutput["data"] | Agent[]): Agent[] {
  if (input.every((agent) => !("request" in agent))) return input as Agent[]
  return (input as AgentListOutput["data"]).map((agent) => {
    // Older payloads carry no request.settings; read it defensively.
    const settings = (agent.request as { settings?: Record<string, unknown> }).settings ?? {}
    return {
    name: agent.id,
    description: agent.description,
    mode: agent.mode,
    hidden: agent.hidden,
    temperature: typeof settings.temperature === "number" ? settings.temperature : undefined,
    topP: typeof settings.topP === "number" ? settings.topP : undefined,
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

export function normalizePermissionRequest(
  input: PermissionV2Request | PermissionRequest | WirePermissionRequest,
): PermissionRequest {
  if ("permission" in input) return input
  return {
    id: input.id,
    sessionID: input.sessionID,
    permission: input.action,
    patterns: input.resources,
    always: input.save ?? [],
    metadata: input.metadata ?? {},
    tool:
      input.source?.type === "tool"
        ? // The wire shape names the tool call `id`; the v2 request names it `callID`.
          {
            messageID: input.source.messageID,
            callID: "callID" in input.source ? input.source.callID : input.source.id,
          }
        : undefined,
  }
}

type WireProvider = {
  id: string
  canonical?: string
  integrationID?: string
  name: string
  source?: string
  env?: string[]
  disabled?: boolean
  api?: { type?: string; package?: string; url?: string; settings?: Record<string, unknown> }
  settings?: Record<string, unknown>
  activation?: string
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
  }
  request?: { headers?: Record<string, string>; body?: Record<string, unknown> }
  variants?: Array<{ id: string; body?: Record<string, unknown>; settings?: Record<string, unknown> }>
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
  modelID?: string
  package?: string
  settings?: Record<string, unknown>
  headers?: Record<string, string>
}

export function normalizeProviderList(
  input: ProviderListOutput["data"] | ProviderListResponse,
  catalog?: ModelListOutput["data"],
  defaultModel?: ModelDefaultOutput["data"],
): NormalizedProviderListResponse {
  if (!Array.isArray(input)) {
    return {
      ...input,
      all: new Map(
        input.all.map((provider) => [
          provider.id,
          {
            ...provider,
            models: Object.fromEntries(
              Object.entries(provider.models).filter(([, model]) => model.status !== "deprecated"),
            ),
          },
        ]),
      ),
    }
  }
  const providers = input as unknown as readonly WireProvider[]
  const models = catalog as unknown as readonly WireModel[] | undefined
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
    } as Provider)
  }

  for (const model of models ?? []) {
    const provider = all.get(model.providerID)
    if (!provider || model.status === "deprecated" || model.enabled === false) continue
    const wire = wireProviders.get(model.providerID)
    const inputs = model.capabilities?.input ?? []
    const outputs = model.capabilities?.output ?? []
    const costs = model.cost ?? []
    const cost = costs.find((item) => item.tier === undefined) ?? costs[0]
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
        reasoning: (model.variants ?? []).some((variant) => variant.id !== "none"),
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
    }
  }

  const defaultModelID = (providerID: string) => {
    if (defaultModel?.providerID === providerID && all.get(providerID)?.models[defaultModel.id]) return defaultModel.id
    return Object.values(all.get(providerID)?.models ?? {})[0]?.id
  }

  return {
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
}

export function sanitizeProject(project: Project) {
  if (!project.icon?.url && !project.icon?.override) return project
  return {
    ...project,
    icon: {
      ...project.icon,
      url: undefined,
      override: undefined,
    },
  }
}

export function normalizeProjectInfo(project: Project | CurrentProject): Project {
  const vcs = project.vcs === "git" ? ("git" as const) : undefined
  if ("worktree" in project) return { ...project, vcs }
  // The promise client's Project carries its worktree as `canonical`.
  return {
    id: project.id,
    worktree: project.canonical,
    vcs,
    name: project.name,
    icon: project.icon,
    commands: project.commands,
    time: project.time,
    sandboxes: project.sandboxes,
  }
}
