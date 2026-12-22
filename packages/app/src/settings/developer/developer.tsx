import { Component, For, Show, createMemo, createSignal, onCleanup, onMount } from "solid-js"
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
import {
  createRewindLog,
  REWIND_LIMIT,
  rewindEventEntry,
  snapshotAt,
  stepRewind,
  type RewindEntry,
} from "./rewind"
import "@/settings/settings.css"

const textRenderingOptions: TextRendering[] = ["auto", "optimizeLegibility", "geometricPrecision", "optimizeSpeed"]

export const SettingsDeveloper: Component = () => {
  const language = useLanguage()
  const settings = useSettings()
  const command = useCommand()
  const surface = useSettingsSurface()
  const api = useExperimentalClient()
  const diagnostics = createDiagnosticsLog()
  const rewind = createRewindLog()
  const [position, setPosition] = createSignal(0)
  const [playing, setPlaying] = createSignal(false)
  let playTimer: ReturnType<typeof setInterval> | undefined

  const pluginConsole = createMemo(() => command.options.find((option) => option.id === "debug.toggle"))
  const entries = () => rewind.entries()
  const clamped = () => Math.min(position(), Math.max(0, entries().length - 1))
  const selected = createMemo(() => entries()[clamped()])
  const snapshot = createMemo(() => snapshotAt(entries(), clamped()))

  const record = (entry: Omit<RewindEntry, "id" | "time">) => {
    const follow = clamped() >= entries().length - 1
    rewind.record(entry)
    if (follow && entries().length > 0) setPosition(entries().length - 1)
  }

  const stopPlayback = () => {
    if (playTimer !== undefined) clearInterval(playTimer)
    playTimer = undefined
    setPlaying(false)
  }

  const startPlayback = () => {
    const total = entries().length
    if (total < 2) return
    if (clamped() >= total - 1) setPosition(0)
    setPlaying(true)
    playTimer = setInterval(() => {
      const count = entries().length
      const next = stepRewind(clamped(), count, 1)
      setPosition(next)
      if (next >= count - 1) stopPlayback()
    }, 600)
  }

  onMount(() => {
    const listener = (event: Event) => {
      if (!settings.developer.rewind()) return
      const target = event.target instanceof Element ? event.target : null
      const checked =
        event.type === "change" && target instanceof HTMLInputElement && (target.type === "checkbox" || target.type === "radio")
          ? target.checked
          : undefined
      record(rewindEventEntry({ type: event.type, target, checked }))
    }
    const types = ["click", "submit", "change"] as const
    for (const type of types) window.addEventListener(type, listener, { capture: true, passive: true })
    onCleanup(() => {
      for (const type of types) window.removeEventListener(type, listener, { capture: true })
      stopPlayback()
    })
  })

  const toggleRewind = (checked: boolean) => {
    settings.developer.setRewind(checked)
    record({
      kind: "recording",
      name: language.t(
        checked ? "settings.developer.rewind.recordingStarted" : "settings.developer.rewind.recordingStopped",
      ),
    })
    // Best effort: servers with the experimental config route keep the flag in sync; local persistence always wins.
    void api.config.update({ experimental: { rewind: checked } }).catch(() => undefined)
  }

  const capture = () => {
    const state = {
      rewind: language.t(
        settings.developer.rewind() ? "settings.developer.diagnostics.on" : "settings.developer.diagnostics.off",
      ),
      viewer: language.t(
        settings.developer.diagnosticViewer() ? "settings.developer.diagnostics.on" : "settings.developer.diagnostics.off",
      ),
      rendering: language.t(`settings.developer.textRendering.${settings.developer.textRendering()}`),
      smoothing: language.t(
        settings.developer.fontSmoothing() ? "settings.developer.diagnostics.on" : "settings.developer.diagnostics.off",
      ),
    }
    diagnostics.add({
      id: `${Date.now()}-${diagnostics.entries().length}`,
      time: Date.now(),
      kind: "snapshot",
      message: language.t("settings.developer.diagnostics.snapshotValue", state),
    })
    record({
      kind: "snapshot",
      name: language.t("settings.developer.rewind.capture"),
      data: {
        rewind: settings.developer.rewind(),
        viewer: settings.developer.diagnosticViewer(),
        textRendering: settings.developer.textRendering(),
        fontSmoothing: settings.developer.fontSmoothing(),
      },
    })
  }

  const clearAll = () => {
    stopPlayback()
    diagnostics.clear()
    rewind.clear()
    setPosition(0)
  }

  const exportCapture = () => {
    const blob = new Blob([rewind.exportJson()], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `coderrupee-rewind-${Date.now()}.json`
    link.click()
    URL.revokeObjectURL(url)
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
                  disabled={diagnostics.entries().length === 0 && entries().length === 0}
                  onClick={clearAll}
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
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-12-medium text-v2-text-text-base">
                  {language.t("settings.developer.rewind.timeline")}
                </span>
                <span class="text-11-regular text-v2-text-text-muted" data-slot="rewind-position">
                  {language.t("settings.developer.rewind.position", {
                    current: entries().length > 0 ? clamped() + 1 : 0,
                    total: entries().length,
                  })}
                </span>
                <div class="ml-auto flex items-center gap-2">
                  <Button
                    size="small"
                    variant="secondary"
                    disabled={entries().length < 2}
                    onClick={() => (playing() ? stopPlayback() : startPlayback())}
                  >
                    {language.t(playing() ? "settings.developer.rewind.pause" : "settings.developer.rewind.play")}
                  </Button>
                  <Button size="small" variant="secondary" disabled={entries().length === 0} onClick={exportCapture}>
                    {language.t("settings.developer.rewind.export")}
                  </Button>
                  <Button
                    size="small"
                    variant="ghost"
                    disabled={entries().length === 0}
                    onClick={clearAll}
                  >
                    {language.t("settings.developer.rewind.clear")}
                  </Button>
                </div>
              </div>

              <Show
                when={entries().length > 0}
                fallback={
                  <span class="mt-2 block text-12-regular text-v2-text-text-muted">
                    {language.t("settings.developer.rewind.empty")}
                  </span>
                }
              >
                <div class="mt-2 flex flex-col gap-2">
                  <input
                    type="range"
                    min="0"
                    max={entries().length - 1}
                    value={clamped()}
                    aria-label={language.t("settings.developer.rewind.scrubLabel")}
                    data-action="settings-developer-rewind-scrub"
                    class="w-full"
                    onInput={(event) => {
                      stopPlayback()
                      setPosition(Number(event.currentTarget.value))
                    }}
                  />
                  <div class="grid gap-2 sm:grid-cols-2">
                    <div
                      class="flex max-h-48 flex-col gap-1 overflow-y-auto rounded border border-v2-border-border-muted p-1"
                      data-slot="rewind-timeline"
                    >
                      <For each={entries()}>
                        {(entry, index) => (
                          <button
                            type="button"
                            class="flex flex-col items-start rounded px-2 py-1 text-start text-12-regular hover:bg-v2-overlay-simple-overlay-hover"
                            classList={{
                              "bg-v2-overlay-simple-overlay-hover": index() === clamped(),
                            }}
                            data-slot="rewind-entry"
                            data-kind={entry.kind}
                            aria-pressed={index() === clamped()}
                            onClick={() => {
                              stopPlayback()
                              setPosition(index())
                            }}
                          >
                            <span class="text-11-regular text-v2-text-text-muted">
                              {new Date(entry.time).toLocaleTimeString()} · {entry.kind}
                            </span>
                            <span class="break-words text-v2-text-text-base">
                              {entry.name}
                              {entry.detail ? ` · ${entry.detail}` : ""}
                            </span>
                          </button>
                        )}
                      </For>
                    </div>

                    <div
                      class="flex flex-col gap-1 rounded border border-v2-border-border-muted p-2 text-12-regular"
                      data-slot="rewind-detail"
                    >
                      <Show when={selected()} fallback={<span class="text-v2-text-text-muted">{language.t("settings.developer.rewind.empty")}</span>}>
                        {(entry) => (
                          <>
                            <span class="text-11-regular text-v2-text-text-muted">
                              {language.t("settings.developer.rewind.selected")}
                            </span>
                            <span class="break-words text-v2-text-text-base">
                              {new Date(entry().time).toLocaleTimeString()} · {entry().kind} · {entry().name}
                            </span>
                            <Show when={entry().detail}>
                              {(detail) => <span class="break-words text-v2-text-text-muted">{detail()}</span>}
                            </Show>
                            <Show when={entry().data}>
                              {(data) => (
                                <code class="break-words font-mono text-11-regular text-v2-text-text-muted">
                                  {JSON.stringify(data())}
                                </code>
                              )}
                            </Show>
                          </>
                        )}
                      </Show>

                      <Show
                        when={snapshot()}
                        fallback={
                          <span class="mt-2 text-11-regular text-v2-text-text-muted">
                            {language.t("settings.developer.rewind.noSnapshot")}
                          </span>
                        }
                      >
                        {(snap) => (
                          <>
                            <span class="mt-2 text-11-regular text-v2-text-text-muted">
                              {language.t("settings.developer.rewind.snapshot")}
                            </span>
                            <For each={Object.entries(snap().data ?? {})}>
                              {([key, value]) => (
                                <span class="break-words text-12-regular text-v2-text-text-base">
                                  {key}: {String(value)}
                                </span>
                              )}
                            </For>
                          </>
                        )}
                      </Show>
                    </div>
                  </div>
                  <span class="text-11-regular text-v2-text-text-muted">
                    {language.t("settings.developer.rewind.retention", { limit: REWIND_LIMIT })}
                  </span>
                </div>
              </Show>

              <Show when={diagnostics.entries().length > 0}>
                <ul class="mt-3 flex flex-col gap-2 border-t border-v2-border-border-muted pt-2">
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
