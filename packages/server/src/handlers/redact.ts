import type { ModelV2 } from "@coderrupee/core/model"
import type { ProviderV2 } from "@coderrupee/core/provider"

const SECRET_KEY = /^(authorization|proxy-authorization|x-api-key|api[-_]?key|token|secret|password|access[-_]?token|refresh[-_]?token)$/i

function redactValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactValue)
  if (!value || typeof value !== "object") return value
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).flatMap(([key, item]) =>
      SECRET_KEY.test(key) ? [] : [[key, redactValue(item)]],
    ),
  )
}

function redactRecord<T extends Record<string, unknown>>(value: T): T {
  return redactValue(value) as T
}

export function redactProvider(provider: ProviderV2.Info): ProviderV2.Info {
  return {
    ...provider,
    api:
      provider.api.type === "aisdk" && provider.api.settings
        ? { ...provider.api, settings: redactRecord(provider.api.settings) }
        : provider.api,
    request: {
      headers: redactRecord(provider.request.headers),
      body: redactRecord(provider.request.body),
    },
  }
}

export function redactModel(model: ModelV2.Info): ModelV2.Info {
  return {
    ...model,
    api:
      model.api.type === "aisdk" && model.api.settings
        ? { ...model.api, settings: redactRecord(model.api.settings) }
        : model.api,
    request: {
      headers: redactRecord(model.request.headers),
      body: redactRecord(model.request.body),
      ...(model.request.variant === undefined ? {} : { variant: model.request.variant }),
    },
    variants: model.variants.map((variant) => ({
      ...variant,
      headers: redactRecord(variant.headers),
      body: redactRecord(variant.body),
    })),
  }
}
