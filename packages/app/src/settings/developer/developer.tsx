import { Component, For, Show, createMemo } from "solid-js"
import { Button } from "@coderrupee/ui/button"
import { Select } from "@coderrupee/ui/select"
import { Switch } from "@coderrupee/ui/switch"
import { useLanguage } from "@/runtime/i18n/language"
import { useCommand } from "@/shell/commands/command"
import { SettingsList } from "@/settings/list"
import { type TextRendering, useSettings } from "@/settings/model"
import { SettingsRow } from "@/settings/row"
import { useSettingsSurface } from "@/settings/surface"
import { useExperimentalClient } from "@/settings/use-experimental-client"
import { createDiagnosticsLog } from "./diagnostics"
import "@/settings/settings.css"

const textRenderingOptions: TextRendering[] = ["auto", "optimizeLegibility", "geometricPrecision", "optimizeSpeed"]

export const SettingsDeveloper: Component = () => {
  const language = useLanguage()
  const settings = useSettings()
  const command = useCommand()
  const surface = useSettingsSurface()
  const api = useExperimentalClient()
  const diagnostics = createDiagnosticsLog()

  const pluginConsole = createMemo(() => command.options.find((option) => option.id === "debug.toggle"))

  const toggleRewind = (checked: boolean) => {
    settings.developer.setRewind(checked)
    // Best effort: servers with the experimental config route keep the flag in sync; local persistence always wins.
    void api.config.update({ experimental: { rewind: checked } }).catch(() => undefined)
  }

  const capture = () => {
    diagnostics.add({
      id: `${Date.now()}-${diagnostics.entries().length}`,
      time: Date.now(),
      kind: "snapshot",
      message: language.t("settings.developer.diagnostics.snapshotValue", {
        rewind: language.t(
          settings.developer.rewind()
            ? "settings.developer.diagnostics.on"
            : "settings.developer.diagnostics.off",
        ),
        viewer: language.t(
          settings.developer.diagnosticViewer()
            ? "settings.developer.diagnostics.on"
            : "settings.developer.diagnostics.off",
        ),
        rendering: language.t(`settings.developer.textRendering.${settings.developer.textRendering()}`),
        smoothing: language.t(
          settings.developer.fontSmoothing()
            ? "settings.developer.diagnostics.on"
            : "settings.developer.diagnostics.off",
        ),
      }),
    })
  }

  return (
    <>
      <div class="settings-tab-header">
        <div class="settings-tab-header-row">
          <div class="flex flex-col gap-1">
            <h2 class="settings-tab-title">{language.t("settings.tab.developer")}</h2>
            <span class="text-11-regular text-v2-text-text-muted">{language.t("settings.developer.description")}</span>
          </div>
        </div>
      </div>

      <div class="settings-tab-body settings-tab-body--sectioned">
        <div class="settings-section">
          <h3 class="settings-section-title">{language.t("settings.developer.section.diagnostics")}</h3>
          <SettingsList>
            <SettingsRow
              title={language.t("settings.developer.row.rewind.title")}
              description={language.t("settings.developer.row.rewind.description")}
            >
              <div data-action="settings-developer-rewind">
                <Switch checked={settings.developer.rewind()} onChange={toggleRewind} />
              </div>
            </SettingsRow>

            <SettingsRow
              title={language.t("settings.developer.row.diagnosticViewer.title")}
              description={language.t("settings.developer.row.diagnosticViewer.description")}
            >
              <div data-action="settings-developer-diagnostic-viewer">
                <Switch
                  checked={settings.developer.diagnosticViewer()}
                  onChange={(checked) => settings.developer.setDiagnosticViewer(checked)}
                />
              </div>
            </SettingsRow>

            <SettingsRow
              title={language.t("settings.developer.row.diagnostics.title")}
              description={language.t("settings.developer.row.diagnostics.description")}
            >
              <div class="flex items-center gap-2" data-action="settings-developer-diagnostics">
                <Button size="small" variant="secondary" onClick={capture}>
                  {language.t("settings.developer.diagnostics.capture")}
                </Button>
                <Button
                  size="small"
                  variant="ghost"
                  disabled={diagnostics.entries().length === 0}
                  onClick={() => diagnostics.clear()}
                >
                  {language.t("settings.developer.diagnostics.clear")}
                </Button>
              </div>
            </SettingsRow>
          </SettingsList>

          <Show when={settings.developer.diagnosticViewer()}>
            <div
              class="mt-3 rounded-md border border-v2-border-border-base bg-v2-background-bg-layer-01 p-3"
              data-component="developer-diagnostics-viewer"
            >
              <Show
                when={diagnostics.entries().length > 0}
                fallback={
                  <span class="text-12-regular text-v2-text-text-muted">
                    {language.t("settings.developer.diagnostics.empty")}
                  </span>
                }
              >
                <ul class="flex flex-col gap-2">
                  <For each={[...diagnostics.entries()].reverse()}>
                    {(entry) => (
                      <li class="flex flex-col gap-0.5 text-12-regular">
                        <span class="text-v2-text-text-muted">
                          {new Date(entry.time).toLocaleTimeString()} · {entry.kind}
                        </span>
                        <span class="break-words text-v2-text-text-base">{entry.message}</span>
                      </li>
                    )}
                  </For>
                </ul>
              </Show>
            </div>
          </Show>
        </div>

        <div class="settings-section">
          <h3 class="settings-section-title">{language.t("settings.developer.section.textRendering")}</h3>
          <SettingsList>
            <SettingsRow
              title={language.t("settings.developer.row.textRendering.title")}
              description={language.t("settings.developer.row.textRendering.description")}
            >
              <Select
                data-action="settings-developer-text-rendering"
                options={textRenderingOptions}
                current={settings.developer.textRendering()}
                value={(option) => option}
                label={(option) => language.t(`settings.developer.textRendering.${option}`)}
                placement="bottom-end"
                gutter={6}
                onSelect={(option) => option && settings.developer.setTextRendering(option)}
              />
            </SettingsRow>

            <SettingsRow
              title={language.t("settings.developer.row.fontSmoothing.title")}
              description={language.t("settings.developer.row.fontSmoothing.description")}
            >
              <div data-action="settings-developer-font-smoothing">
                <Switch
                  checked={settings.developer.fontSmoothing()}
                  onChange={(checked) => settings.developer.setFontSmoothing(checked)}
                />
              </div>
            </SettingsRow>
          </SettingsList>
        </div>

        <div class="settings-section">
          <h3 class="settings-section-title">{language.t("settings.developer.section.plugins")}</h3>
          <SettingsList>
            <SettingsRow
              title={language.t("settings.developer.row.pluginConsole.title")}
              description={language.t("settings.developer.row.pluginConsole.description")}
            >
              <div class="flex items-center gap-2" data-action="settings-developer-plugin-console">
                <Show
                  when={pluginConsole()}
                  fallback={
                    <Button size="small" variant="secondary" onClick={() => surface.select("extensions")}>
                      {language.t("settings.developer.pluginConsole.openExtensions")}
                    </Button>
                  }
                >
                  <Button
                    size="small"
                    variant="secondary"
                    onClick={() => command.trigger("debug.toggle")}
                  >
                    {language.t("settings.developer.pluginConsole.open")}
                  </Button>
                </Show>
              </div>
            </SettingsRow>
          </SettingsList>
          <Show when={!pluginConsole()}>
            <span class="mt-2 block text-12-regular text-v2-text-text-muted">
              {language.t("settings.developer.pluginConsole.unavailable")}
            </span>
          </Show>
        </div>
      </div>
    </>
  )
}
