import type { IntegrationInfo } from "@coderrupee/client/promise"
import { providerAccounts } from "@/settings/providers/accounts"
import { connectMethods } from "./machine"

// The TUI's integration groups, with connected integrations pulled up into their own group first. Unlike the TUI,
// Go comes before Console here.
export const PROVIDER_PICKER_POPULAR = ["opencode-go", "opencode", "openai", "github-copilot", "anthropic", "google"]

export function isEnvironmentOnlyIntegration(integration: IntegrationInfo) {
  return connectMethods(integration).length === 0 && providerAccounts(integration).length === 0
}

export function providerPickerGroups(integrations: readonly IntegrationInfo[], filter: string) {
  const query = filter.trim().toLowerCase()
  const all = integrations
    .filter((row) => row.metadata?.source !== "mcp")
    .filter((row) => !query || `${row.id} ${row.name}`.toLowerCase().includes(query))
  const connected = all
    .filter((row) => row.connections.length > 0)
    .toSorted((a, b) => a.name.localeCompare(b.name))
  const unconnected = all.filter((row) => row.connections.length === 0)
  const popular = unconnected
    .filter((row) => PROVIDER_PICKER_POPULAR.includes(row.id))
    .toSorted((a, b) => PROVIDER_PICKER_POPULAR.indexOf(a.id) - PROVIDER_PICKER_POPULAR.indexOf(b.id))
  const services = unconnected
    .filter((row) => !PROVIDER_PICKER_POPULAR.includes(row.id))
    .toSorted((a, b) => a.name.localeCompare(b.name))

  return {
    all,
    connected,
    popular,
    services,
  }
}
