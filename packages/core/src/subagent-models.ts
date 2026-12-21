export * as SubagentModels from "./subagent-models"

export type Role = "explore" | "general" | "background"

export type Roles = {
  readonly explore?: string
  readonly general?: string
  readonly background?: string
}

export type Config = {
  readonly subagent_models?: Roles
}

export type Resolved = {
  readonly providerID: string
  readonly id: string
}

export function resolve(
  config: Config | undefined,
  input: { readonly agent?: string; readonly background?: boolean },
): Resolved | undefined {
  const roles = config?.subagent_models
  if (!roles) return undefined
  const candidates: Role[] = []
  if (input.background) candidates.push("background")
  const agent = input.agent?.toLowerCase()
  if (agent === "explore" || agent === "general" || agent === "background") {
    if (!candidates.includes(agent)) candidates.push(agent)
  }
  for (const role of candidates) {
    const raw = roles[role]
    if (!raw) continue
    const [providerID, ...rest] = raw.split("/")
    if (!providerID || rest.length === 0) continue
    return { providerID, id: rest.join("/") }
  }
  return undefined
}
