type Provider = {
  id: string
  integrationID?: string
  name: string
}

const CONSOLE_INTEGRATION_IDS = new Set(["coderrupee", "opencode"])
const CONSOLE_ROOT_IDS = new Set(["opencode", "coderrupee"])

function isConsoleIntegration(provider: Provider) {
  return provider.integrationID !== undefined && CONSOLE_INTEGRATION_IDS.has(provider.integrationID)
}

export function consoleProviderGroup<T extends Provider>(providers: readonly T[]) {
  const root = providers.find((provider) => CONSOLE_ROOT_IDS.has(provider.id) && isConsoleIntegration(provider))
  if (!root) return
  const suffix = root.name.endsWith(" / CoderRupee") ? " / CoderRupee" : " / OpenCode"

  if (!root.name.endsWith(suffix)) return
  const workspace = root.name.slice(0, -suffix.length).trim()

  if (!workspace) return
  const prefix = `${workspace} / `

  return {
    root,
    workspace,
    prefix,
    providers: providers.filter(
      (provider) => provider.integrationID === root.integrationID && provider.name.startsWith(prefix),
    ),
  }
}

// A signed-in Console workspace adds its own providers next to the free `opencode` catalog.
export function consoleCatalogLoaded(providers: readonly Provider[]) {
  return (
    consoleProviderGroup(providers) !== undefined ||
    providers.some((provider) => isConsoleIntegration(provider) && !CONSOLE_ROOT_IDS.has(provider.id))
  )
}

export function consoleProviderName(group: { prefix: string }, name: string) {
  return name.startsWith(group.prefix) ? name.slice(group.prefix.length) : name
}
