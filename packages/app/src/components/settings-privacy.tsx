import { Component, createResource } from "solid-js"
import { Switch } from "@coderrupee/ui/switch"
import { useLanguage } from "@/context/language"
import { usePlatform } from "@/context/platform"
import { useServerSync } from "@/context/server-sync"
import { SettingsList } from "./settings-list"
import { SettingsRow } from "./settings-general"

export const SettingsPrivacy: Component = () => {
  const language = useLanguage()
  const platform = usePlatform()
  const serverSync = useServerSync()

  const [crashReports, { mutate: setCrashReports }] = createResource(
    () => true,
    async () => {
      const server = serverSync().data.config.experimental?.crash_reports
      if (server !== undefined) return server
      return Promise.resolve(platform.getCrashReportsEnabled?.() ?? false).catch(() => false)
    },
    { initialValue: false },
  )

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
      </div>
    </div>
  )
}
