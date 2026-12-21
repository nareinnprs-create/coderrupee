export type RunModelInput = {
  providerID: string
  modelID: string
}

export function parseRunModel(value: string | undefined): { model: RunModelInput; variant?: string } | undefined {
  if (!value) return undefined
  const hash = value.lastIndexOf("#")
  const base = hash > 0 ? value.slice(0, hash) : value
  const variant = hash > 0 ? value.slice(hash + 1) : undefined
  const [providerID, ...rest] = base.split("/")
  return {
    model: { providerID, modelID: rest.join("/") },
    ...(variant ? { variant } : {}),
  }
}
