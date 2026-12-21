import { Component, For, Show, createMemo, createResource } from "solid-js"
import { createStore } from "solid-js/store"
import { Button } from "@coderrupee/ui/button"
import { Select } from "@coderrupee/ui/select"
import { Switch } from "@coderrupee/ui/switch"
import { TextInput } from "@coderrupee/ui/text-input"
import { useLanguage } from "@/runtime/i18n/language"
import { usePlatform } from "@/runtime/platform/platform"
import { formatServerError } from "@/runtime/server/errors"
import { useSettings } from "@/settings/model"
import { SettingsList } from "@/settings/list"
import { SettingsRow } from "@/settings/row"
import { ExperimentalApiError, isUnsupportedError } from "@/settings/experimental-api"
import { localDeviceName, mergePushDevices, pushPaused } from "@/settings/push-logic"
import { useExperimentalClient } from "@/settings/use-experimental-client"
import { useSettingsSurface } from "@/settings/surface"
import {
  createSoundSettingsController,
  soundOptions,
  type SoundSettingsController,
} from "@/settings/general/controllers"
import "@/settings/settings.css"

const soundSettings = {
  agent: {
    action: "settings-sounds-agent",
    title: "settings.general.sounds.agent.title",
    description: "settings.general.sounds.agent.description",
  },
  permissions: {
    action: "settings-sounds-permissions",
    title: "settings.general.sounds.permissions.title",
    description: "settings.general.sounds.permissions.description",
  },
  questions: {
    action: "settings-sounds-questions",
    title: "settings.general.sounds.questions.title",
    description: "settings.general.sounds.questions.description",
  },
  errors: {
    action: "settings-sounds-errors",
    title: "settings.general.sounds.errors.title",
    description: "settings.general.sounds.errors.description",
  },
} as const

const SoundSetting: Component<{
  kind: "agent" | "permissions" | "questions" | "errors"
  channel: SoundSettingsController["agent"]
}> = (props) => {
  const language = useLanguage()
  const config = () => soundSettings[props.kind]

  return (
    <SettingsRow title={language.t(config().title)} description={language.t(config().description)}>
      <Select
        data-action={config().action}
        options={soundOptions}
        current={props.channel.current()}
        value={(option) => option.id}
        label={(option) => language.t(option.label)}
        onHighlight={props.channel.highlight}
        onSelect={props.channel.select}
        placement="bottom-end"
        gutter={6}
      />
    </SettingsRow>
  )
}

const PushSettingsSection: Component = () => {
  const language = useLanguage()
  const settings = useSettings()
  const platform = usePlatform()
  const surface = useSettingsSurface()
  const api = useExperimentalClient()
  const [state, setState] = createStore<{ message: string | undefined; busy: boolean; version: number }>({
    message: undefined,
    busy: false,
    version: 0,
  })
  const [serverPush, { refetch }] = createResource(
    () => `${state.version}:${surface.server()?.key ?? ""}`,
    () => api.push.get().catch((error: unknown) => ({ error })),
  )

  const serverState = () => {
    const value = serverPush.latest

    return value && !("error" in value) ? value : undefined
  }
  const serverError = () => {
    const value = serverPush.latest

    return value && "error" in value ? value.error : undefined
  }
  const devices = createMemo(() =>
    mergePushDevices(
      (serverState()?.devices ?? []).map((device) => ({
        id: device.id,
        name: device.name || device.id,
        platform: device.platform,
        lastSeenAt: device.lastSeenAt,
      })),
      settings.push.devices(),
    ),
  )

  const messageFor = (error: unknown) => {
    if (isUnsupportedError(error)) return language.t("settings.notifications.push.unavailable")
    if (error instanceof ExperimentalApiError) {
      if (error.status === 0) return language.t("settings.experimental.noServer")
      if (!error.message) return language.t("settings.experimental.requestFailed", { status: error.status })
    }
    return formatServerError(error, language.t)
  }

  const saveServerSettings = (input: { paused: boolean; pausedUntil?: number }) => {
    void api.push
      .settingsSet(input)
      .catch((error: unknown) => {
        if (!isUnsupportedError(error)) setState("message", messageFor(error))
      })
  }

  const togglePaused = (checked: boolean) => {
    settings.push.setPaused(checked)
    saveServerSettings({ paused: checked, pausedUntil: settings.push.pausedUntil() })
  }

  const setPausedUntil = (value: string) => {
    const time = value ? new Date(value).getTime() : undefined
    const next = time !== undefined && Number.isFinite(time) ? time : undefined

    settings.push.setPausedUntil(next)
    saveServerSettings({ paused: settings.push.paused(), pausedUntil: next })
  }

  const untilValue = () => {
    const time = settings.push.pausedUntil()

    if (time === undefined) return ""
    const date = new Date(time)
    const pad = (value: number) => String(value).padStart(2, "0")

    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
  }

  const registerDevice = async () => {
    const id = `local:${platform.platform}:${platform.os ?? "unknown"}`
    const name = localDeviceName(platform.platform, platform.os)

    settings.push.addDevice({ id, name, platform: platform.platform, lastSeenAt: Date.now() })
    setState("message", undefined)
    setState("busy", true)

    try {
      await api.push.deviceRegister({ name, platform: platform.platform })
      setState("version", (value) => value + 1)
      await refetch()
    } catch (error) {
      // The local registry still keeps the device when the server has no push endpoint.
      if (!isUnsupportedError(error)) setState("message", messageFor(error))
    } finally {
      setState("busy", false)
    }
  }

  const removeDevice = async (deviceID: string, local: boolean | undefined) => {
    setState("message", undefined)
    setState("busy", true)

    if (local) settings.push.removeDevice(deviceID)

    try {
      await api.push.deviceRemove(deviceID)
      setState("version", (value) => value + 1)
      await refetch()
    } catch (error) {
      if (!isUnsupportedError(error)) setState("message", messageFor(error))
    } finally {
      setState("busy", false)
    }
  }

  const testNotification = () => {
    void platform
      .notify(
        language.t("settings.notifications.push.test.title"),
        language.t("settings.notifications.push.test.body"),
      )
      .catch((error: unknown) => setState("message", formatServerError(error, language.t)))
  }

  return (
    <div class="settings-section">
      <h3 class="settings-section-title">{language.t("settings.notifications.push.section")}</h3>
      <div
        class="mb-3 rounded-md border border-v2-border-border-base bg-v2-background-bg-layer-01 p-3 text-12-regular text-v2-text-text-muted"
        data-component="push-relay-notice"
      >
        {language.t("settings.notifications.push.relayNotice")}
      </div>
      <SettingsList>
        <SettingsRow
          title={language.t("settings.notifications.push.paused.title")}
          description={language.t("settings.notifications.push.paused.description")}
        >
          <div data-action="settings-notifications-push-paused">
            <Switch
              checked={settings.push.paused()}
              onChange={togglePaused}
            />
          </div>
        </SettingsRow>
        <SettingsRow
          title={language.t("settings.notifications.push.until.title")}
          description={language.t("settings.notifications.push.until.description")}
        >
          <div class="flex items-center gap-2" data-action="settings-notifications-push-until">
            <TextInput
              type="datetime-local"
              appearance="base"
              value={untilValue()}
              aria-label={language.t("settings.notifications.push.until.title")}
              onInput={(event) => setPausedUntil(event.currentTarget.value)}
            />
            <Show when={settings.push.pausedUntil() !== undefined}>
              <Button size="small" variant="ghost" onClick={() => setPausedUntil("")}>
                {language.t("settings.notifications.push.until.clear")}
              </Button>
            </Show>
          </div>
        </SettingsRow>
        <SettingsRow
          title={language.t("settings.notifications.push.test.title")}
          description={language.t("settings.notifications.push.test.description")}
        >
          <div data-action="settings-notifications-push-test">
            <Button size="small" variant="secondary" onClick={testNotification}>
              {language.t("settings.notifications.push.test.action")}
            </Button>
          </div>
        </SettingsRow>
        <SettingsRow
          title={language.t("settings.notifications.push.devices.title")}
          description={language.t("settings.notifications.push.devices.description")}
        >
          <div data-action="settings-notifications-push-devices">
            <Button size="small" variant="secondary" disabled={state.busy} onClick={() => void registerDevice()}>
              {language.t("settings.notifications.push.devices.register")}
            </Button>
          </div>
        </SettingsRow>
      </SettingsList>

      <div class="mt-3 flex flex-col gap-2">
        <Show
          when={devices().length > 0}
          fallback={
            <span class="text-12-regular text-v2-text-text-muted">
              {language.t("settings.notifications.push.devices.empty")}
            </span>
          }
        >
          <For each={devices()}>
            {(device) => (
              <div class="flex items-center justify-between gap-3 rounded-md border border-v2-border-border-base px-3 py-2">
                <div class="flex min-w-0 flex-col">
                  <span class="truncate text-13-medium text-v2-text-text-base">{device.name}</span>
                  <span class="text-11-regular text-v2-text-text-muted">
                    {device.id}
                    <Show when={device.local}> · {language.t("settings.notifications.push.devices.local")}</Show>
                    <Show when={device.lastSeenAt}>
                      {" "}
                      · {new Date(device.lastSeenAt ?? 0).toLocaleString()}
                    </Show>
                  </span>
                </div>
                <Button
                  size="small"
                  variant="ghost-danger"
                  disabled={state.busy}
                  onClick={() => void removeDevice(device.id, device.local)}
                >
                  {language.t("settings.notifications.push.devices.remove")}
                </Button>
              </div>
            )}
          </For>
        </Show>
        <Show when={pushPaused({ paused: settings.push.paused(), pausedUntil: settings.push.pausedUntil() }, Date.now())}>
          <span class="text-12-regular text-v2-text-text-muted">
            {language.t("settings.notifications.push.paused.active")}
          </span>
        </Show>
        <Show when={state.message ?? (serverError() ? messageFor(serverError()) : undefined)}>
          {(message) => (
            <span class="text-12-regular text-v2-text-text-muted" role="status">
              {message()}
            </span>
          )}
        </Show>
      </div>
    </div>
  )
}

export const SettingsNotifications: Component = () => {
  const language = useLanguage()
  const settings = useSettings()
  const sounds = createSoundSettingsController()

  return (
    <>
      <div class="settings-tab-header">
        <div class="settings-tab-header-row">
          <div class="flex flex-col gap-1">
            <h2 class="settings-tab-title">{language.t("settings.tab.notifications")}</h2>
            <span class="text-11-regular text-v2-text-text-muted">
              {language.t("settings.notifications.description")}
            </span>
          </div>
        </div>
      </div>

      <div class="settings-tab-body settings-tab-body--sectioned">
        <div class="settings-section">
          <h3 class="settings-section-title">{language.t("settings.general.section.notifications")}</h3>
          <SettingsList>
            <SettingsRow
              title={language.t("settings.general.notifications.agent.title")}
              description={language.t("settings.general.notifications.agent.description")}
            >
              <div data-action="settings-notifications-agent">
                <Switch
                  checked={settings.notifications.agent()}
                  onChange={(checked) => settings.notifications.setAgent(checked)}
                />
              </div>
            </SettingsRow>

            <SettingsRow
              title={language.t("settings.general.notifications.permissions.title")}
              description={language.t("settings.general.notifications.permissions.description")}
            >
              <div data-action="settings-notifications-permissions">
                <Switch
                  checked={settings.notifications.permissions()}
                  onChange={(checked) => settings.notifications.setPermissions(checked)}
                />
              </div>
            </SettingsRow>

            <SettingsRow
              title={language.t("settings.general.notifications.questions.title")}
              description={language.t("settings.general.notifications.questions.description")}
            >
              <div data-action="settings-notifications-questions">
                <Switch
                  hideLabel
                  checked={settings.notifications.questions()}
                  onChange={(checked) => settings.notifications.setQuestions(checked)}
                >
                  {language.t("settings.general.notifications.questions.title")}
                </Switch>
              </div>
            </SettingsRow>

            <SettingsRow
              title={language.t("settings.general.notifications.errors.title")}
              description={language.t("settings.general.notifications.errors.description")}
            >
              <div data-action="settings-notifications-errors">
                <Switch
                  checked={settings.notifications.errors()}
                  onChange={(checked) => settings.notifications.setErrors(checked)}
                />
              </div>
            </SettingsRow>

            <SettingsRow
              title={language.t("settings.general.notifications.preview.title")}
              description={language.t("settings.general.notifications.preview.description")}
            >
              <div data-action="settings-notifications-preview">
                <Switch
                  checked={settings.notifications.preview()}
                  onChange={(checked) => settings.notifications.setPreview(checked)}
                />
              </div>
            </SettingsRow>

            <SettingsRow
              title={language.t("settings.general.notifications.sound.title")}
              description={language.t("settings.general.notifications.sound.description")}
            >
              <div data-action="settings-notifications-sound">
                <Switch
                  checked={settings.notifications.sound()}
                  onChange={(checked) => settings.notifications.setSound(checked)}
                />
              </div>
            </SettingsRow>
          </SettingsList>
        </div>

        <div class="settings-section">
          <h3 class="settings-section-title">{language.t("settings.general.section.sounds")}</h3>
          <SettingsList>
            <SoundSetting kind="agent" channel={sounds.agent} />
            <SoundSetting kind="permissions" channel={sounds.permissions} />
            <SoundSetting kind="questions" channel={sounds.questions} />
            <SoundSetting kind="errors" channel={sounds.errors} />
            <SettingsRow
              title={language.t("settings.general.sounds.interface.title")}
              description={language.t("settings.general.sounds.interface.description")}
            >
              <div data-action="settings-sounds-interface">
                <Switch
                  checked={settings.sounds.interfaceEnabled()}
                  onChange={(checked) => settings.sounds.setInterfaceEnabled(checked)}
                />
              </div>
            </SettingsRow>
          </SettingsList>
        </div>

        <PushSettingsSection />
      </div>
    </>
  )
}
