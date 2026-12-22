import type { NormalizedProviderListResponse } from "@coderrupee/session-ui/context"

const emptyProviderCatalog: NormalizedProviderListResponse = { all: new Map(), connected: [], default: {} }

type DirectoryCatalog = {
  ready: boolean
  providers: NormalizedProviderListResponse
}

type ProviderCatalogInput =
  | {
      explicit: true
      directory?: string
      catalog?: DirectoryCatalog
    }
  | {
      explicit: false
      directory?: string
      catalog?: DirectoryCatalog
      global: NormalizedProviderListResponse
    }

export type ModelReference = { providerID: string; modelID: string; variant?: string }

// Model IDs may contain `/` (`cloudflare-2/@cf/zai-org/glm-5.3`), so only the first separator splits provider.
export function parseModelReference(value: string): ModelReference | undefined {
  const providerEnd = value.indexOf("/")
  if (providerEnd <= 0) return undefined
  const providerID = value.slice(0, providerEnd)
  const rest = value.slice(providerEnd + 1)
  const variantStart = rest.indexOf("#")
  const modelID = variantStart === -1 ? rest : rest.slice(0, variantStart)
  const variant = variantStart === -1 ? undefined : rest.slice(variantStart + 1)
  if (!modelID) return undefined
  return { providerID, modelID, ...(variant ? { variant } : {}) }
}

type LegacyModel = string | { providerID: string; model?: string; modelID?: string; variant?: string }

export function selectProviderCatalog(input: ProviderCatalogInput) {
  if (input.directory && input.catalog?.ready) return input.catalog.providers
  if (input.explicit) return emptyProviderCatalog
  return input.global
}

export function resolveDefaultModel(
  current: NormalizedProviderListResponse["defaultModel"],
  legacy: LegacyModel | undefined,
): ModelReference | undefined {
  if (current !== undefined) return current ?? undefined
  if (!legacy) return undefined
  if (typeof legacy !== "string") {
    const modelID = legacy.modelID ?? legacy.model
    if (!modelID) return undefined
    return {
      providerID: legacy.providerID,
      modelID,
      ...(legacy.variant ? { variant: legacy.variant } : {}),
    }
  }
  return parseModelReference(legacy)
}
