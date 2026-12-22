import type { ConnectionInfo, IntegrationInfo } from "@coderrupee/client/promise"

export type ProviderAccount = Extract<ConnectionInfo, { type: "credential" }> & { active?: boolean }

export function providerAccounts(integration: IntegrationInfo | undefined) {
  const accounts = (integration?.connections.filter((connection) => connection.type === "credential") ??
    []) as ProviderAccount[]
  // The server normally lists the active account first; honor an explicit active flag when present.
  if (accounts.some((account) => account.active === true))
    return accounts.toSorted((a, b) => Number(b.active === true) - Number(a.active === true))
  return accounts
}

export function activeProviderAccount(integration: IntegrationInfo | undefined) {
  const accounts = providerAccounts(integration)
  return accounts.find((account) => account.active === true) ?? accounts[0]
}
