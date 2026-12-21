/* oxlint-disable typescript-eslint/unbound-method -- SDK UI components are standalone functions on the context. */
import { createMemo, createSignal, For, Show } from "solid-js"
import { createLatest, usePlugin, type ServerRef } from "@coderrupee/plugin/gui"
import {
  getPushState,
  PUSH_CONTRACT,
  registerPushDevice,
  removePushDevice,
  removePushSessionBell,
  setPushSessionBell,
  setPushSettings,
  updatePushDevice,
  type PushBellLevel,
  type PushDevice,
  type PushResult,
  type PushSettings,
} from "./api"
import type definition from "./index"

type UntilChoice = "none" | "1h" | "8h" | "24h"

function untilFor(choice: UntilChoice): number | undefined {
  if (choice === "none") return undefined
  const hours = choice === "1h" ? 1 : choice === "8h" ? 8 : 24

  return Date.now() + hours * 3_600_000
}

function untilChoice(until: number | undefined): UntilChoice {
  if (!until || until <= Date.now()) return "none"
  const remaining = until - Date.now()

  if (remaining <= 1.5 * 3_600_000) return "1h"
  if (remaining <= 12 * 3_600_000) return "8h"

  return "24h"
}

const untilOptions: readonly { readonly value: UntilChoice; readonly key: string }[] = [
  { value: "none", key: "until.none" },
  { value: "1h", key: "until.1h" },
  { value: "8h", key: "until.8h" },
  { value: "24h", key: "until.24h" },
]

const levelOptions: readonly { readonly value: PushBellLevel; readonly key: string }[] = [
  { value: "all", key: "level.all" },
  { value: "attention", key: "level.attention" },
  { value: "none", key: "level.none" },
]

export default function PushPage(props: { readonly server: () => ServerRef | undefined }) {
  const ctx = usePlugin<typeof definition>()
  const [version, setVersion] = createSignal(0)
  const [busy, setBusy] = createSignal(false)
  const [actionError, setActionError] = createSignal<string>()

  const state = createLatest(
    () => {
      const server = props.server()

      if (!server?.connected) return undefined
      version()

      return { url: server.url, password: server.password }
    },
    (input, signal) => getPushState({ baseUrl: input.url, password: input.password, signal }),
  )

  const current = createMemo(() => {
    const result = state.latest

    return result?.status === "ok" ? result.value : undefined
  })

  const devices = () => current()?.devices ?? []
  const settings = (): PushSettings => current()?.settings ?? { paused: false }
  const unsupported = () => state.latest?.status === "unsupported"
  const loadError = () => {
    const result = state.latest

    return result?.status === "error" ? result.message : undefined
  }

  const base = () => {
    const server = props.server()

    return server ? { baseUrl: server.url, password: server.password, signal: ctx.signal } : undefined
  }

  const act = async (run: (options: NonNullable<ReturnType<typeof base>>) => Promise<PushResult<unknown>>) => {
    const options = base()

    if (!options || busy()) return
    setBusy(true)
    setActionError(undefined)
    const result = await run(options)

    if (ctx.signal.aborted) return
    if (result.status === "error") setActionError(result.message)
    else if (result.status === "unsupported") {
      setActionError(
        ctx.t("error.unsupported", {
          contract: `${PUSH_CONTRACT.state}; ${PUSH_CONTRACT.devices}; ${PUSH_CONTRACT.sessions}; ${PUSH_CONTRACT.settings}`,
        }),
      )
    } else setVersion((value) => value + 1)
    setBusy(false)
  }

  const changeSettings = (next: PushSettings) => act((options) => setPushSettings({ ...options, settings: next }))

  const register = async () => {
    const platform = await ctx.dialogs.select({
      title: ctx.t("device.platform"),
      options: [
        { title: ctx.t("platform.desktop"), value: "desktop" as const },
        { title: ctx.t("platform.web"), value: "web" as const },
        { title: ctx.t("platform.ios"), value: "ios" as const },
        { title: ctx.t("platform.android"), value: "android" as const },
      ],
    })

    if (!platform || ctx.signal.aborted) return
    const name = await ctx.dialogs.prompt({
      title: ctx.t("device.register"),
      placeholder: ctx.t("device.name"),
    })

    if (!name || ctx.signal.aborted) return
    await act((options) => registerPushDevice({ ...options, input: { platform, name } }))
  }

  const rename = async (device: PushDevice) => {
    const name = await ctx.dialogs.prompt({
      title: ctx.t("device.rename"),
      value: device.name ?? "",
      placeholder: ctx.t("device.name"),
    })

    if (!name || ctx.signal.aborted) return
    await act((options) => updatePushDevice({ ...options, id: device.id, patch: { name } }))
  }

  const remove = async (device: PushDevice) => {
    const label = device.name ?? device.id
    const confirmed = await ctx.dialogs.confirm({
      title: ctx.t("device.remove.title"),
      description: ctx.t("device.remove.description", { name: label }),
      confirm: ctx.t("device.remove.confirm"),
      danger: true,
    })

    if (!confirmed || ctx.signal.aborted) return
    await act((options) => removePushDevice({ ...options, id: device.id }))
  }

  const setBell = (sessionID: string, level: PushBellLevel, choice: UntilChoice) =>
    act((options) => setPushSessionBell({ ...options, sessionID, level, until: untilFor(choice) }))

  const clearBell = (sessionID: string) => act((options) => removePushSessionBell({ ...options, sessionID }))

  return (
    <ctx.ui.SettingsLayout title={ctx.t("title")} description={ctx.t("description")}>
      <ctx.ui.SettingsSection
        title={ctx.t("relay.title")}
        footer={
          <>
            <p class="text-[12px] text-v2-text-text-muted" data-slot="push-relay-notice">
              {ctx.t("relay.notice")}
            </p>
            <Show when={actionError()}>
              <p class="mt-1 text-text-danger-base" role="alert">
                {actionError()}
              </p>
            </Show>
          </>
        }
      >
        <ctx.ui.SettingsRow id="settings-push" title={ctx.t("relay.row.title")} description={ctx.t("relay.row.description")} />
      </ctx.ui.SettingsSection>

      <Show when={!props.server()?.connected}>
        <ctx.ui.SettingsSection>
          <ctx.ui.SettingsRow title={ctx.t("error.noServer")} />
        </ctx.ui.SettingsSection>
      </Show>

      <Show when={props.server()?.connected && unsupported()}>
        <ctx.ui.SettingsSection>
          <ctx.ui.SettingsRow
            title={ctx.t("error.unsupportedTitle")}
            description={ctx.t("error.unsupported", {
              contract: `${PUSH_CONTRACT.state}; ${PUSH_CONTRACT.devices}; ${PUSH_CONTRACT.sessions}; ${PUSH_CONTRACT.settings}`,
            })}
          />
        </ctx.ui.SettingsSection>
      </Show>

      <Show when={props.server()?.connected && state.latest?.status === "error"}>
        <ctx.ui.SettingsSection>
          <ctx.ui.SettingsRow title={ctx.t("error.load")} description={loadError()} />
        </ctx.ui.SettingsSection>
      </Show>

      <Show when={current()}>
        <ctx.ui.SettingsSection title={ctx.t("settings.title")}>
          <ctx.ui.SettingsRow title={ctx.t("settings.paused")} description={ctx.t("settings.paused.description")}>
            <ctx.ui.Switch
              label={ctx.t("settings.paused")}
              hideLabel
              checked={settings().paused}
              disabled={busy()}
              onChange={(paused) => void changeSettings({ paused, until: paused ? settings().until : undefined })}
            />
          </ctx.ui.SettingsRow>
          <ctx.ui.SettingsRow title={ctx.t("settings.until")} description={ctx.t("settings.until.description")}>
            <ctx.ui.Select
              label={ctx.t("settings.until")}
              value={untilChoice(settings().until)}
              disabled={busy()}
              options={untilOptions.map((option) => ({ value: option.value, label: ctx.t(option.key) }))}
              onChange={(choice) =>
                void changeSettings({ paused: settings().paused || choice !== "none", until: untilFor(choice) })
              }
            />
          </ctx.ui.SettingsRow>
        </ctx.ui.SettingsSection>

        <ctx.ui.SettingsSection title={ctx.t("devices.title")}>
          <Show when={devices().length === 0}>
            <ctx.ui.SettingsRow title={ctx.t("devices.empty")} description={ctx.t("devices.emptyDescription")} />
          </Show>
          <For each={devices()}>
            {(device) => (
              <ctx.ui.SettingsRow
                title={device.name ?? device.id}
                description={
                  <span class="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>{ctx.t(`platform.${device.platform}`)}</span>
                    <Show when={device.endpoint ?? device.token}>
                      <span>{device.endpoint ?? ctx.t("device.tokenSet")}</span>
                    </Show>
                    <Show when={device.updated}>
                      {(updated) => (
                        <span>
                          {ctx.t("device.updated", { time: new Date(updated()).toLocaleString(ctx.locale.locale()) })}
                        </span>
                      )}
                    </Show>
                  </span>
                }
              >
                <div class="flex items-center gap-2">
                  <ctx.ui.Button size="small" variant="ghost" disabled={busy()} onClick={() => void rename(device)}>
                    {ctx.t("device.rename")}
                  </ctx.ui.Button>
                  <ctx.ui.Button size="small" variant="ghost" disabled={busy()} onClick={() => void remove(device)}>
                    {ctx.t("device.remove")}
                  </ctx.ui.Button>
                </div>
              </ctx.ui.SettingsRow>
            )}
          </For>
          <ctx.ui.SettingsRow title={ctx.t("device.register")} description={ctx.t("device.register.description")}>
            <ctx.ui.Button size="small" busy={busy()} disabled={busy()} onClick={() => void register()}>
              {ctx.t("device.register")}
            </ctx.ui.Button>
          </ctx.ui.SettingsRow>
        </ctx.ui.SettingsSection>

        <ctx.ui.SettingsSection title={ctx.t("sessions.title")} footer={<p class="text-[12px] text-v2-text-text-muted">{ctx.t("sessions.notice")}</p>}>
          <Show when={ctx.sessions.list().length === 0}>
            <ctx.ui.SettingsRow title={ctx.t("sessions.empty")} />
          </Show>
          <For each={ctx.sessions.list()}>
            {(session) => {
              const bell = () => current()?.sessions.find((item) => item.sessionID === session.id)
              const level = () => bell()?.level ?? "all"
              const choice = () => untilChoice(bell()?.until)

              return (
                <ctx.ui.SettingsRow title={session.id} description={ctx.t("sessions.row.description")}>
                  <div class="flex items-center gap-2">
                    <ctx.ui.Select
                      label={ctx.t("sessions.level")}
                      value={level()}
                      disabled={busy()}
                      options={levelOptions.map((option) => ({ value: option.value, label: ctx.t(option.key) }))}
                      onChange={(next) => void setBell(session.id, next, choice())}
                    />
                    <ctx.ui.Select
                      label={ctx.t("sessions.until")}
                      value={choice()}
                      disabled={busy()}
                      options={untilOptions.map((option) => ({ value: option.value, label: ctx.t(option.key) }))}
                      onChange={(next) => void setBell(session.id, level(), next)}
                    />
                    <Show when={bell()}>
                      <ctx.ui.Button size="small" variant="ghost" disabled={busy()} onClick={() => void clearBell(session.id)}>
                        {ctx.t("sessions.clear")}
                      </ctx.ui.Button>
                    </Show>
                  </div>
                </ctx.ui.SettingsRow>
              )
            }}
          </For>
        </ctx.ui.SettingsSection>
      </Show>
    </ctx.ui.SettingsLayout>
  )
}
