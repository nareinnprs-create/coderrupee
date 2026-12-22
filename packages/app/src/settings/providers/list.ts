import {
  customProviderConfigEntries,
  isCustomProvider,
  isProviderDisabled,
  isRecord,
  type ProviderConfigSource,
} from "@/components/dialog-custom-provider-form"
import type { Provider } from "@/runtime/server/types"

/**
 * The server catalog drops disabled and keyless configured providers. Merge them back so Settings can show, edit,
 * re-enable and delete every provider the user configured.
 */
export function mergeConfiguredProviders(connected: readonly Provider[], config: ProviderConfigSource): Provider[] {
  const entries = customProviderConfigEntries(config)
  const entryByID = new Map(entries.map((item) => [item.id, item]))
  const byID = new Map(
    connected.map((provider) => {
      const disabled = isProviderDisabled(provider.id, entryByID.get(provider.id)?.entry, config)
      return [provider.id, disabled && !provider.disabled ? { ...provider, disabled: true } : provider]
    }),
  )

  for (const item of entries) {
    const disabled = isProviderDisabled(item.id, item.entry, config)
    const existing = byID.get(item.id)

    if (existing) {
      if (disabled && !existing.disabled) byID.set(item.id, { ...existing, disabled: true })
      continue
    }

    const entry = item.entry
    byID.set(item.id, {
      id: item.id,
      name: typeof entry.name === "string" ? entry.name : item.id,
      source: isCustomProvider(entry) ? "custom" : "config",
      env: Array.isArray(entry.env) ? entry.env.filter((name): name is string => typeof name === "string") : [],
      ...(disabled ? { disabled: true } : {}),
      options: isRecord(entry.options) ? entry.options : {},
      models: {},
      integrationID: item.id,
    })
  }

  for (const id of Object.keys(config.localModels ?? {})) {
    if (byID.has(id)) continue
    const disabled = isProviderDisabled(id, undefined, config)
    byID.set(id, {
      id,
      name: id,
      source: "config",
      env: [],
      ...(disabled ? { disabled: true } : {}),
      options: {},
      models: {},
    })
  }

  return [...byID.values()]
}
