import { Component, For, Show, createResource } from "solid-js"
import { Switch } from "@coderrupee/ui/switch"
import { useLanguage } from "@/context/language"
import { usePlatform } from "@/context/platform"
import { useServerSync } from "@/context/server-sync"
import { useServerSDK } from "@/runtime/server/client"
import { SettingsList } from "./settings-list"
import { SettingsRow } from "./settings-general"

type CrashReport = {
  kind: string
  message: string
  stack?: string
  at: string
  app_version: string
  platform: string
}

export const SettingsPrivacy: Component = () => {
  const language = useLanguage()
  const platform = usePlatform()
  const serverSync = useServerSync()
  const sdk = useServerSDK()

  const [crashReports, { mutate: setCrashReports }] = createResource(
    () => true,
    async () => {
      const server = serverSync().data.config.experimental?.crash_reports
      if (server !== undefined) return server
      return Promise.resolve(platform.getCrashReportsEnabled?.() ?? false).catch(() => false)
    },
    { initialValue: false },
  )

  // The promise client predates the debug group, so read the local report list with the same
  // Basic credentials the client uses.
  const [crashes] = createResource(async () => {
    const http = sdk.http
    const response = await fetch(new URL("/api/crashes", http.url), {
      headers: { Authorization: "Basic " + btoa(`coderrupee:${http.password ?? ""}`) },
      signal: AbortSignal.timeout(10_000),
    }).catch(() => undefined)
    if (!response?.ok) return []
    return ((await response.json().catch(() => [])) ?? []) as CrashReport[]
  })

  const onCrashReportsChange = (checked: boolean) => {
    setCrashReports(checked)
    const rollback = () => setCrashReports(!checked)
    const update = Promise.resolve(platform.setCrashReportsEnabled?.(checked)).then(() =>
      // Persists experimental.crash_reports so the setting survives a sidecar restart.
      serverSync().updateConfig({ experimental: { crash_reports: checked } }),
    )
    void update.catch(rollback)
  }

  return (
    <div class="flex flex-col h-full overflow-y-auto no-scrollbar px-4 pb-10 sm:px-10 sm:pb-10">
      <div class="sticky top-0 z-10 bg-[linear-gradient(to_bottom,var(--surface-stronger-non-alpha)_calc(100%_-_24px),transparent)]">
        <div class="flex flex-col gap-1 pt-6 pb-8">
          <h2 class="text-16-medium text-text-strong">{language.t("settings.tab.privacy")}</h2>
        </div>
      </div>

      <div class="flex flex-col gap-8 w-full">
        <SettingsList>
          <SettingsRow
            title={language.t("settings.privacy.row.crashReports.title")}
            description={language.t("settings.privacy.row.crashReports.description")}
          >
            <div data-action="settings-crash-reports">
              <Switch
                checked={crashReports.latest}
                disabled={!platform.setCrashReportsEnabled}
                onChange={onCrashReportsChange}
              />
            </div>
          </SettingsRow>
        </SettingsList>

        <div class="flex flex-col gap-3">
          <div class="flex flex-col gap-1">
            <h3 class="text-14-medium text-text-strong">
              {language.t("settings.privacy.row.recentCrashes.title")}
            </h3>
            <p class="text-12-regular text-text-weak">
              {language.t("settings.privacy.row.recentCrashes.description")}
            </p>
          </div>
          <Show
            when={(crashes.latest ?? []).length > 0}
            fallback={<p class="text-12-regular text-text-weak">{language.t("settings.privacy.recentCrashes.empty")}</p>}
          >
            <SettingsList>
              <For each={crashes.latest ?? []}>
                {(crash) => (
                  <SettingsRow title={crash.kind} description={`${crash.at} · ${crash.message}`}>
                    <span class="text-12-regular text-text-weak">{crash.app_version}</span>
                  </SettingsRow>
                )}
              </For>
            </SettingsList>
          </Show>
        </div>
      </div>
    </div>
  )
}
