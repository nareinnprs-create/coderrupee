import type { Component } from "solid-js"
import { SettingsProviders as ProvidersSettings } from "@/settings/providers/providers"

// Compatibility wrapper for the legacy settings dialog; active settings render the new page directly.
export const SettingsProviders: Component<{ onBack?: () => void }> = () => {
  return <ProvidersSettings directory={undefined} />
}
