import type { ModelV2 } from "@coderrupee/core/model"
import type { ProviderV2 } from "@coderrupee/core/provider"

const SECRET_KEY = /^(authorization|proxy-authorization|x-api-key|api[-_]?key|token|secret|password|access[-_]?token|refresh[-_]?token)$/i
const CONFIG_SECRET_KEY =
  /^(.*authorization|x-.*-api-key|x-.*-token|api[-_]?key|token|secret|password|access[-_]?token|refresh[-_]?token|client[-_]?secret|private[-_]?key)$/i

/** Placeholder returned by public config reads for secret-bearing values. */
export const REDACTED_SECRET = "[redacted]"

function redactValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactValue)
  if (!value || typeof value !== "object") return value
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).flatMap(([key, item]) =>
      SECRET_KEY.test(key) ? [] : [[key, redactValue(item)]],
    ),
  )
}

function redactConfigValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactConfigValue)
  if (!value || typeof value !== "object") return value
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, item]) => [
      key,
      CONFIG_SECRET_KEY.test(key) && typeof item === "string" ? REDACTED_SECRET : redactConfigValue(item),
    ]),
  )
}

/**
 * Public projection of a config document: secret-bearing values (provider API keys,
 * auth headers, tokens, client secrets) are replaced with `[redacted]`.
 */
export function redactConfig<T>(value: T): T {
  return redactConfigValue(value) as T
}

function stripPreservedSecretsValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripPreservedSecretsValue)
  if (!value || typeof value !== "object") return value
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).flatMap(([key, item]) => {
      if (CONFIG_SECRET_KEY.test(key) && (item === REDACTED_SECRET || item === "")) return []
      return [[key, stripPreservedSecretsValue(item)]]
    }),
  )
}

/**
 * Removes redacted/blank secret fields from an incoming config patch so editing a
 * redacted document preserves the stored secret. Explicit removal uses `null` (or
 * `{ "$delete": true }`).
 */
export function stripPreservedSecrets<T>(value: T): T {
  return stripPreservedSecretsValue(value) as T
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
