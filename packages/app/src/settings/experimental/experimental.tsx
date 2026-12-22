import { Component, createResource } from "solid-js"
import { Switch } from "@coderrupee/ui/switch"
import { Select } from "@coderrupee/ui/select"
import { usePlatform } from "@/runtime/platform/platform"
import { useLanguage } from "@/runtime/i18n/language"
import { SettingsList } from "@/settings/list"
import { useSettings } from "@/settings/model"
import { SettingsRow } from "@/settings/row"
import { useTimelinePreferences } from "@/session/timeline/preferences"
import "@/settings/settings.css"

export const experimentalSettingsAvailable = true

export const SettingsExperimental: Component = () => {
  const language = useLanguage()
  const settings = useSettings()
  const platform = usePlatform()
  const timelinePreferences = useTimelinePreferences()

  const [crashReports, { mutate: setCrashReports }] = createResource(
    () => (platform.getCrashReportsEnabled ? true : false),
    () => Promise.resolve(platform.getCrashReportsEnabled?.() ?? false).catch(() => false),
    { initialValue: false },
  )

  const onCrashReportsChange = (checked: boolean) => {
    setCrashReports(checked)
    const update = platform.setCrashReportsEnabled?.(checked)
    if (!update) return
    void Promise.resolve(update).catch(() => setCrashReports(!checked))
  }

  return (
    <>
      <div class="settings-tab-header">
        <div class="settings-tab-header-row">
          <div class="flex flex-col gap-1">
            <h2 class="settings-tab-title">{language.t("settings.tab.experimental")}</h2>
            <span class="text-11-regular text-v2-text-text-muted">
              {language.t("settings.experimental.description")}
            </span>
          </div>
        </div>
      </div>

      <div class="settings-tab-body">
        <div class="settings-section">
          <SettingsList>
            <SettingsRow
              title={language.t("settings.experimental.row.tabGroups.title")}
              description={language.t("settings.experimental.row.tabGroups.description")}
            >
              <div data-action="settings-tab-groups">
                <Switch
                  checked={settings.general.tabGroups()}
                  onChange={(checked) => settings.general.setTabGroups(checked)}
                  hideLabel
                >
                  {language.t("settings.experimental.row.tabGroups.title")}
                </Switch>
              </div>
            </SettingsRow>
            <SettingsRow
              title={language.t("settings.experimental.row.sidebarOrganize.title")}
              description={language.t("settings.experimental.row.sidebarOrganize.description")}
            >
              <Select
                data-action="settings-sidebar-organize"
                options={settings.general.sidebarOrganizeOptions}
                current={settings.general.sidebarOrganize()}
                label={(mode) => language.t(`settings.experimental.sidebarOrganize.${mode}`)}
                onSelect={(mode) => mode && settings.general.setSidebarOrganize(mode)}
                placement="bottom-end"
                gutter={6}
              />
            </SettingsRow>
            <SettingsRow
              title={language.t("settings.experimental.row.newTimeline.title")}
              description={language.t("settings.experimental.row.newTimeline.description")}
            >
              <div data-action="settings-new-timeline">
                <Switch
                  checked={settings.general.newTimeline()}
                  onChange={(checked) => settings.general.setNewTimeline(checked)}
                  hideLabel
                >
                  {language.t("settings.experimental.row.newTimeline.title")}
                </Switch>
              </div>
            </SettingsRow>
            <SettingsRow
              title={language.t("settings.experimental.row.readableTimeline.title")}
              description={language.t("settings.experimental.row.readableTimeline.description")}
            >
              <div data-action="settings-timeline-readable">
                <Switch
                  checked={timelinePreferences.preferences().readable}
                  onChange={(checked) => timelinePreferences.set("readable", checked)}
                  hideLabel
                >
                  {language.t("settings.experimental.row.readableTimeline.title")}
                </Switch>
              </div>
            </SettingsRow>
            <SettingsRow
              title={language.t("settings.experimental.row.smoothTimeline.title")}
              description={language.t("settings.experimental.row.smoothTimeline.description")}
            >
              <div data-action="settings-timeline-smooth">
                <Switch
                  checked={timelinePreferences.preferences().smooth}
                  onChange={(checked) => timelinePreferences.set("smooth", checked)}
                  hideLabel
                >
                  {language.t("settings.experimental.row.smoothTimeline.title")}
                </Switch>
              </div>
            </SettingsRow>
            <SettingsRow
              title={language.t("settings.experimental.row.timelineIconTiles.title")}
              description={language.t("settings.experimental.row.timelineIconTiles.description")}
            >
              <div data-action="settings-timeline-icon-tiles">
                <Switch
                  checked={timelinePreferences.preferences().iconTiles}
                  onChange={(checked) => timelinePreferences.set("iconTiles", checked)}
                  hideLabel
                >
                  {language.t("settings.experimental.row.timelineIconTiles.title")}
                </Switch>
              </div>
            </SettingsRow>
            <SettingsRow
              title={language.t("settings.experimental.row.findPreviews.title")}
              description={language.t("settings.experimental.row.findPreviews.description")}
            >
              <div data-action="settings-find-previews">
                <Switch
                  checked={timelinePreferences.preferences().findPreviews}
                  onChange={(checked) => timelinePreferences.set("findPreviews", checked)}
                  hideLabel
                >
                  {language.t("settings.experimental.row.findPreviews.title")}
                </Switch>
              </div>
            </SettingsRow>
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
            <SettingsRow
              title={language.t("settings.experimental.row.unifiedSearch.title")}
              description={language.t("settings.experimental.row.unifiedSearch.description")}
            >
              <div data-action="settings-unified-search">
                <Switch
                  checked={settings.general.unifiedSearch()}
                  onChange={(checked) => settings.general.setUnifiedSearch(checked)}
                  hideLabel
                >
                  {language.t("settings.experimental.row.unifiedSearch.title")}
                </Switch>
              </div>
            </SettingsRow>
            <SettingsRow
              title={language.t("settings.experimental.row.newQuestionUI.title")}
              description={language.t("settings.experimental.row.newQuestionUI.description")}
            >
              <div data-action="settings-new-question-ui">
                <Switch
                  checked={settings.general.newQuestionUI()}
                  onChange={(checked) => settings.general.setNewQuestionUI(checked)}
                  hideLabel
                >
                  {language.t("settings.experimental.row.newQuestionUI.title")}
                </Switch>
              </div>
            </SettingsRow>
          </SettingsList>
        </div>
      </div>
    </>
  )
}
