import { Component, For, Show, createMemo, createResource } from "solid-js"
import { createStore } from "solid-js/store"
import { Button } from "@coderrupee/ui/button"
import { Select } from "@coderrupee/ui/select"
import { Switch } from "@coderrupee/ui/switch"
import { Textarea } from "@coderrupee/ui/textarea"
import { TextInput } from "@coderrupee/ui/text-input"
import { useLanguage } from "@/runtime/i18n/language"
import { useData } from "@/runtime/server/current"
import { formatServerError } from "@/runtime/server/errors"
import { SettingsList } from "@/settings/list"
import { SettingsRow } from "@/settings/row"
import { ExperimentalApiError, isUnsupportedError, type AutomationInfo } from "@/settings/experimental-api"
import { useExperimentalClient } from "@/settings/use-experimental-client"
import { useSettingsSurface } from "@/settings/surface"
import {
  automationFormFromInfo,
  automationTitle,
  automationTriggerPresets,
  buildAutomationInput,
  defaultAutomationForm,
  describeTrigger,
  nextRunDescriptor,
  sortAutomations,
  type AutomationForm,
  type AutomationTriggerPreset,
} from "./automations-logic"
import "@/settings/settings.css"

const actionTypes = ["prompt", "shell", "code"] as const

export const SettingsAutomations: Component = () => {
  const language = useLanguage()
  const api = useExperimentalClient()
  const surface = useSettingsSurface()
  const data = useData()
  const [state, setState] = createStore<{
    version: number
    form: AutomationForm
    editingID: string | undefined
    message: string | undefined
    busy: boolean
  }>({
    version: 0,
    form: { ...defaultAutomationForm },
    editingID: undefined,
    message: undefined,
    busy: false,
  })
  const [result, { refetch }] = createResource(
    () => `${state.version}:${surface.server()?.key ?? ""}`,
    () => api.automations.list(),
  )

  const automations = createMemo(() => sortAutomations(result.latest ?? []))
  const sessions = createMemo(() => data.session.list().filter((session) => !session.parentID))
  const agents = createMemo(() => {
    const list = data.location.agent.list(data.location.default()) ?? []

    return list.filter((agent) => !agent.hidden).map((agent) => agent.id)
  })
  const agentOptions = createMemo(() => ["", ...agents()])

  const messageFor = (error: unknown) => {
    if (isUnsupportedError(error)) return language.t("settings.automations.unavailable")
    if (error instanceof ExperimentalApiError) {
      if (error.status === 0) return language.t("settings.experimental.noServer")
      if (!error.message) return language.t("settings.experimental.requestFailed", { status: error.status })
    }
    return formatServerError(error, language.t)
  }

  const run = async (task: () => Promise<unknown>) => {
    setState("busy", true)
    setState("message", undefined)

    try {
      await task()
      setState("version", (value) => value + 1)
      await refetch()
    } catch (error) {
      setState("message", messageFor(error))
    } finally {
      setState("busy", false)
    }
  }

  const resetForm = () => {
    setState("form", { ...defaultAutomationForm })
    setState("editingID", undefined)
  }

  const save = () => {
    const built = buildAutomationInput(state.form)

    if (built.error) {
      setState("message", language.t(built.error))
      return
    }

    const editingID = state.editingID

    void run(async () => {
      if (editingID) {
        const updated = await api.automations.update(editingID, built.input)

        if (updated && built.input.enabled !== undefined && updated.enabled !== built.input.enabled) {
          if (built.input.enabled) await api.automations.resume(editingID)
          else await api.automations.pause(editingID)
        }
      } else {
        const created = await api.automations.create(built.input)

        if (created && built.input.enabled === false) await api.automations.pause(created.id)
      }
      resetForm()
    })
  }

  const edit = (info: AutomationInfo) => {
    setState("form", automationFormFromInfo(info))
    setState("editingID", info.id)
    setState("message", undefined)
  }

  const nextRunLabel = (info: AutomationInfo) => {
    const descriptor = nextRunDescriptor(info, Date.now())

    if (descriptor.state === "paused") return language.t("settings.automations.next.paused")
    if (descriptor.state === "running") return language.t("settings.automations.next.running")
    if (descriptor.state === "none") return language.t("settings.automations.next.none")
    if (descriptor.state === "due") return language.t("settings.automations.next.due")
    const minutes = Math.floor(descriptor.ms / 60_000)

    if (minutes < 1) return language.t("settings.automations.next.underMinute")
    if (minutes < 60) return language.t("settings.automations.next.inMinutes", { count: minutes })
    const hours = Math.round(minutes / 60)

    if (hours < 48) return language.t("settings.automations.next.inHours", { count: hours })
    return language.t("settings.automations.next.inDays", { count: Math.round(hours / 24) })
  }

  const triggerLabel = (info: AutomationInfo) => {
    const descriptor = describeTrigger(info.trigger)
    const kind = language.t(`settings.automations.triggerKind.${descriptor.kind}`)

    return descriptor.detail ? `${kind} · ${descriptor.detail}` : kind
  }

  const actionLabel = (info: AutomationInfo) => {
    const action = info.action

    if (!action) return ""
    if (action.type === "prompt") return language.t("settings.automations.action.prompt")
    if (action.type === "shell") return language.t("settings.automations.action.shell")
    return language.t("settings.automations.action.code")
  }

  return (
    <>
      <div class="settings-tab-header">
        <div class="settings-tab-header-row">
          <div class="flex min-w-0 flex-col gap-1">
            <h2 class="settings-tab-title">{language.t("settings.tab.automations")}</h2>
            <span class="text-11-regular text-v2-text-text-muted">
              {language.t("settings.automations.description")}
            </span>
          </div>
          <div class="settings-tab-header-actions">
            <Button size="small" variant="secondary" onClick={() => void refetch()} disabled={state.busy}>
              {language.t("settings.automations.refresh")}
            </Button>
          </div>
        </div>
      </div>

      <div class="settings-tab-body settings-tab-body--sectioned">
        <div class="settings-section">
          <h3 class="settings-section-title">
            {state.editingID ? language.t("settings.automations.editTitle") : language.t("settings.automations.createTitle")}
          </h3>
          <SettingsList>
            <SettingsRow
              title={language.t("settings.automations.row.name.title")}
              description={language.t("settings.automations.row.name.description")}
            >
              <TextInput
                data-action="settings-automations-name"
                type="text"
                appearance="base"
                value={state.form.name}
                aria-label={language.t("settings.automations.row.name.title")}
                placeholder={language.t("settings.automations.row.name.placeholder")}
                onInput={(event) => setState("form", "name", event.currentTarget.value)}
              />
            </SettingsRow>

            <SettingsRow
              title={language.t("settings.automations.row.enabled.title")}
              description={language.t("settings.automations.row.enabled.description")}
            >
              <div data-action="settings-automations-enabled">
                <Switch
                  checked={state.form.enabled}
                  onChange={(checked) => setState("form", "enabled", checked)}
                />
              </div>
            </SettingsRow>

            <SettingsRow
              title={language.t("settings.automations.row.trigger.title")}
              description={language.t("settings.automations.row.trigger.description")}
            >
              <Select
                data-action="settings-automations-trigger"
                options={[...automationTriggerPresets]}
                current={state.form.triggerPreset}
                value={(option) => option}
                label={(option) => language.t(`settings.automations.trigger.${option}`)}
                placement="bottom-end"
                gutter={6}
                onSelect={(option) => option && setState("form", "triggerPreset", option as AutomationTriggerPreset)}
              />
            </SettingsRow>

            <Show when={state.form.triggerPreset === "once"}>
              <SettingsRow
                title={language.t("settings.automations.row.at.title")}
                description={language.t("settings.automations.row.at.description")}
              >
                <TextInput
                  data-action="settings-automations-at"
                  type="datetime-local"
                  appearance="base"
                  value={state.form.at}
                  aria-label={language.t("settings.automations.row.at.title")}
                  onInput={(event) => setState("form", "at", event.currentTarget.value)}
                />
              </SettingsRow>
            </Show>

            <Show
              when={["daily", "weekdays", "weekends", "monthly", "hourly"].includes(state.form.triggerPreset)}
            >
              <SettingsRow
                title={language.t("settings.automations.row.time.title")}
                description={language.t("settings.automations.row.time.description")}
              >
                <TextInput
                  data-action="settings-automations-time"
                  type="time"
                  appearance="base"
                  value={state.form.time}
                  aria-label={language.t("settings.automations.row.time.title")}
                  onInput={(event) => setState("form", "time", event.currentTarget.value)}
                />
              </SettingsRow>
            </Show>

            <Show when={state.form.triggerPreset === "monthly"}>
              <SettingsRow
                title={language.t("settings.automations.row.day.title")}
                description={language.t("settings.automations.row.day.description")}
              >
                <TextInput
                  data-action="settings-automations-day"
                  type="number"
                  min={1}
                  max={31}
                  appearance="base"
                  value={state.form.dayOfMonth}
                  aria-label={language.t("settings.automations.row.day.title")}
                  onInput={(event) => setState("form", "dayOfMonth", event.currentTarget.value)}
                />
              </SettingsRow>
            </Show>

            <Show when={state.form.triggerPreset === "minutes"}>
              <SettingsRow
                title={language.t("settings.automations.row.minutes.title")}
                description={language.t("settings.automations.row.minutes.description")}
              >
                <TextInput
                  data-action="settings-automations-minutes"
                  type="number"
                  min={1}
                  max={59}
                  appearance="base"
                  value={state.form.minutes}
                  aria-label={language.t("settings.automations.row.minutes.title")}
                  onInput={(event) => setState("form", "minutes", event.currentTarget.value)}
                />
              </SettingsRow>
            </Show>

            <Show when={state.form.triggerPreset === "interval"}>
              <SettingsRow
                title={language.t("settings.automations.row.interval.title")}
                description={language.t("settings.automations.row.interval.description")}
              >
                <TextInput
                  data-action="settings-automations-interval"
                  type="text"
                  appearance="base"
                  value={state.form.every}
                  aria-label={language.t("settings.automations.row.interval.title")}
                  placeholder={language.t("settings.automations.row.interval.placeholder")}
                  onInput={(event) => setState("form", "every", event.currentTarget.value)}
                />
              </SettingsRow>
            </Show>

            <Show when={state.form.triggerPreset === "event"}>
              <SettingsRow
                title={language.t("settings.automations.row.event.title")}
                description={language.t("settings.automations.row.event.description")}
              >
                <TextInput
                  data-action="settings-automations-event"
                  type="text"
                  appearance="base"
                  value={state.form.event}
                  aria-label={language.t("settings.automations.row.event.title")}
                  placeholder={language.t("settings.automations.row.event.placeholder")}
                  onInput={(event) => setState("form", "event", event.currentTarget.value)}
                />
              </SettingsRow>
              <SettingsRow
                title={language.t("settings.automations.row.eventArgs.title")}
                description={language.t("settings.automations.row.eventArgs.description")}
              >
                <Textarea
                  data-action="settings-automations-event-args"
                  rows={2}
                  value={state.form.eventArgs}
                  aria-label={language.t("settings.automations.row.eventArgs.title")}
                  placeholder={language.t("settings.automations.row.eventArgs.placeholder")}
                  onInput={(event) => setState("form", "eventArgs", event.currentTarget.value)}
                />
              </SettingsRow>
            </Show>

            <Show when={state.form.triggerPreset === "custom"}>
              <SettingsRow
                title={language.t("settings.automations.row.cron.title")}
                description={language.t("settings.automations.row.cron.description")}
              >
                <TextInput
                  data-action="settings-automations-cron"
                  type="text"
                  appearance="base"
                  value={state.form.cron}
                  aria-label={language.t("settings.automations.row.cron.title")}
                  placeholder={language.t("settings.automations.row.cron.placeholder")}
                  onInput={(event) => setState("form", "cron", event.currentTarget.value)}
                />
              </SettingsRow>
            </Show>

            <Show when={state.form.triggerPreset !== "event"}>
              <SettingsRow
                title={language.t("settings.automations.row.tz.title")}
                description={language.t("settings.automations.row.tz.description")}
              >
                <TextInput
                  data-action="settings-automations-tz"
                  type="text"
                  appearance="base"
                  value={state.form.tz}
                  aria-label={language.t("settings.automations.row.tz.title")}
                  placeholder={language.t("settings.automations.row.tz.placeholder")}
                  onInput={(event) => setState("form", "tz", event.currentTarget.value)}
                />
              </SettingsRow>
            </Show>

            <SettingsRow
              title={language.t("settings.automations.row.action.title")}
              description={language.t("settings.automations.row.action.description")}
            >
              <Select
                data-action="settings-automations-action"
                options={[...actionTypes]}
                current={state.form.actionType}
                value={(option) => option}
                label={(option) => language.t(`settings.automations.action.${option}`)}
                placement="bottom-end"
                gutter={6}
                onSelect={(option) => option && setState("form", "actionType", option)}
              />
            </SettingsRow>

            <Show when={state.form.actionType === "prompt"}>
              <SettingsRow
                title={language.t("settings.automations.row.prompt.title")}
                description={language.t("settings.automations.row.prompt.description")}
              >
                <Textarea
                  data-action="settings-automations-prompt"
                  rows={3}
                  value={state.form.prompt}
                  aria-label={language.t("settings.automations.row.prompt.title")}
                  placeholder={language.t("settings.automations.row.prompt.placeholder")}
                  onInput={(event) => setState("form", "prompt", event.currentTarget.value)}
                />
              </SettingsRow>
              <SettingsRow
                title={language.t("settings.automations.row.promptTarget.title")}
                description={language.t("settings.automations.row.promptTarget.description")}
              >
                <Select
                  data-action="settings-automations-prompt-target"
                  options={["subagent", "session"] as const}
                  current={state.form.promptTarget}
                  value={(option) => option}
                  label={(option) => language.t(`settings.automations.promptTarget.${option}`)}
                  placement="bottom-end"
                  gutter={6}
                  onSelect={(option) => option && setState("form", "promptTarget", option)}
                />
              </SettingsRow>
              <Show when={state.form.promptTarget === "subagent"}>
                <SettingsRow
                  title={language.t("settings.automations.row.agent.title")}
                  description={language.t("settings.automations.row.agent.description")}
                >
                  <Select
                    data-action="settings-automations-agent"
                    options={agentOptions()}
                    current={state.form.agent}
                    value={(option) => option}
                    label={(option) =>
                      option || language.t("settings.automations.agent.default")
                    }
                    placement="bottom-end"
                    gutter={6}
                    onSelect={(option) => {
                      if (option === undefined || option === null) return
                      setState("form", "agent", option)
                    }}
                  />
                </SettingsRow>
              </Show>
              <Show when={state.form.promptTarget === "session"}>
                <SettingsRow
                  title={language.t("settings.automations.row.session.title")}
                  description={language.t("settings.automations.row.session.description")}
                >
                  <TextInput
                    data-action="settings-automations-session"
                    type="text"
                    appearance="base"
                    value={state.form.session}
                    aria-label={language.t("settings.automations.row.session.title")}
                    placeholder={language.t("settings.automations.row.session.placeholder")}
                    onInput={(event) => setState("form", "session", event.currentTarget.value)}
                  />
                </SettingsRow>
              </Show>
            </Show>

            <Show when={state.form.actionType === "shell" || state.form.actionType === "code"}>
              <div
                class="rounded-md border border-v2-border-border-base bg-v2-background-bg-layer-01 p-3 text-12-regular text-v2-text-text-muted"
                data-component="automations-exec-warning"
              >
                {language.t("settings.automations.execWarning")}
              </div>
              <SettingsRow
                title={language.t("settings.automations.row.execOptIn.title")}
                description={language.t("settings.automations.row.execOptIn.description")}
              >
                <div data-action="settings-automations-exec-opt-in">
                  <Switch
                    checked={state.form.acknowledgeExec}
                    onChange={(checked) => setState("form", "acknowledgeExec", checked)}
                  />
                </div>
              </SettingsRow>
            </Show>

            <Show when={state.form.actionType === "shell"}>
              <SettingsRow
                title={language.t("settings.automations.row.command.title")}
                description={language.t("settings.automations.row.command.description")}
              >
                <Textarea
                  data-action="settings-automations-command"
                  rows={2}
                  value={state.form.command}
                  aria-label={language.t("settings.automations.row.command.title")}
                  onInput={(event) => setState("form", "command", event.currentTarget.value)}
                />
              </SettingsRow>
            </Show>

            <Show when={state.form.actionType === "code"}>
              <SettingsRow
                title={language.t("settings.automations.row.code.title")}
                description={language.t("settings.automations.row.code.description")}
              >
                <Textarea
                  data-action="settings-automations-code"
                  rows={3}
                  value={state.form.code}
                  aria-label={language.t("settings.automations.row.code.title")}
                  onInput={(event) => setState("form", "code", event.currentTarget.value)}
                />
              </SettingsRow>
            </Show>

            <div class="flex justify-end gap-2 py-3">
              <Show when={state.editingID}>
                <Button size="normal" variant="ghost" onClick={resetForm} disabled={state.busy}>
                  {language.t("settings.automations.cancel")}
                </Button>
              </Show>
              <Button size="normal" variant="secondary" onClick={save} disabled={state.busy}>
                {state.editingID
                  ? language.t("settings.automations.save")
                  : language.t("settings.automations.create")}
              </Button>
            </div>
          </SettingsList>
        </div>

        <Show when={state.message}>
          <div class="text-12-regular text-v2-text-text-danger" role="alert">
            {state.message}
          </div>
        </Show>

        <div class="settings-section">
          <h3 class="settings-section-title">{language.t("settings.automations.listTitle")}</h3>
          <Show
            when={automations().length > 0}
            fallback={
              <div class="text-12-regular text-v2-text-text-muted">
                <Show
                  when={!result.loading}
                  fallback={language.t("settings.automations.loading")}
                >
                  {result.error
                    ? messageFor(result.error)
                    : language.t("settings.automations.empty")}
                </Show>
              </div>
            }
          >
            <SettingsList>
              <For each={automations()}>
                {(item) => (
                  <div class="flex flex-col gap-2 border-b border-v2-border-border-base py-4 last:border-none">
                    <div class="flex flex-wrap items-start justify-between gap-3">
                      <div class="flex min-w-0 flex-col gap-1">
                        <span class="flex items-center gap-2 text-14-medium text-v2-text-text-strong">
                          <span class="truncate">{automationTitle(item)}</span>
                          <Show when={item.running}>
                            <span class="rounded-xs border border-v2-border-border-base px-1 text-11-regular">
                              {language.t("settings.automations.status.running")}
                            </span>
                          </Show>
                          <Show when={item.status === "paused" || item.enabled === false}>
                            <span class="rounded-xs border border-v2-border-border-base px-1 text-11-regular">
                              {language.t("settings.automations.status.paused")}
                            </span>
                          </Show>
                        </span>
                        <span class="text-12-regular text-v2-text-text-muted">
                          {triggerLabel(item)} · {actionLabel(item)} · {nextRunLabel(item)} ·{" "}
                          {language.t("settings.automations.runCount", { count: item.runCount ?? 0 })}
                          <Show when={item.lastOutcome}>
                            {" "}
                            · {language.t("settings.automations.lastOutcome", { outcome: item.lastOutcome ?? "" })}
                          </Show>
                        </span>
                      </div>
                      <div class="flex flex-wrap items-center gap-2">
                        <Button
                          size="small"
                          variant="secondary"
                          disabled={state.busy}
                          onClick={() => void run(() => api.automations.run(item.id))}
                        >
                          {language.t("settings.automations.run")}
                        </Button>
                        <Show
                          when={item.status === "paused" || item.enabled === false}
                          fallback={
                            <Button
                              size="small"
                              variant="secondary"
                              disabled={state.busy}
                              onClick={() => void run(() => api.automations.pause(item.id))}
                            >
                              {language.t("settings.automations.pause")}
                            </Button>
                          }
                        >
                          <Button
                            size="small"
                            variant="secondary"
                            disabled={state.busy}
                            onClick={() => void run(() => api.automations.resume(item.id))}
                          >
                            {language.t("settings.automations.resume")}
                          </Button>
                        </Show>
                        <Button
                          size="small"
                          variant="ghost"
                          disabled={state.busy}
                          onClick={() => edit(item)}
                        >
                          {language.t("settings.automations.edit")}
                        </Button>
                        <Button
                          size="small"
                          variant="ghost-danger"
                          disabled={state.busy}
                          onClick={() => void run(() => api.automations.remove(item.id))}
                        >
                          {language.t("settings.automations.delete")}
                        </Button>
                      </div>
                    </div>
                    <Show when={item.lastOutput}>
                      <details class="text-12-regular text-v2-text-text-muted">
                        <summary class="cursor-pointer">
                          {language.t("settings.automations.lastOutput")}
                        </summary>
                        <pre class="mt-2 max-h-60 overflow-auto whitespace-pre-wrap break-words rounded-md bg-v2-background-bg-layer-01 p-2 font-mono text-11-regular">
                          {item.lastOutput}
                        </pre>
                      </details>
                    </Show>
                    <Show when={item.timeout !== undefined || item.expires !== undefined}>
                      <span class="text-11-regular text-v2-text-text-muted">
                        <Show when={item.timeout !== undefined}>
                          {language.t("settings.automations.timeout", { value: item.timeout ?? 0 })}
                        </Show>
                        <Show when={item.expires !== undefined}>
                          {" "}
                          {language.t("settings.automations.expires", { value: String(item.expires) })}
                        </Show>
                      </span>
                    </Show>
                  </div>
                )}
              </For>
            </SettingsList>
          </Show>
        </div>
      </div>
    </>
  )
}
