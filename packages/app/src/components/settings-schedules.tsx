import type { ScheduleInfo, Session } from "@coderrupee/sdk/v2/client"
import { useParams } from "@solidjs/router"
import { type Component, type JSX, For, Show, createMemo, createResource, createSignal } from "solid-js"
import { createStore } from "solid-js/store"
import { Button } from "@coderrupee/ui/button"
import { Select } from "@coderrupee/ui/select-compat"
import { TextField } from "@coderrupee/ui/text-field"
import { Tag } from "@coderrupee/ui/v2/badge-v2"
import { useServerSDK } from "@/context/server-sdk"
import { useLanguage } from "@/context/language"
import { decode64 } from "@/utils/base64"
import { SettingsList } from "./settings-list"
import {
  buildCreateRequest,
  describeNext,
  describeWhen,
  sortSchedules,
  type WhenKind,
} from "./settings-schedules-logic"

const KINDS: WhenKind[] = ["in", "every", "cron", "at"]

const PLACEHOLDERS: Record<WhenKind, string> = {
  in: "30 minutes",
  every: "1 hour",
  cron: "0 9 * * 1-5",
  at: "2026-10-27T09:00",
}

export const SettingsSchedules: Component = () => {
  const language = useLanguage()
  const sdk = useServerSDK()
  const directory = createMemo(() => decode64(useParams().dir))
  const [version, setVersion] = createSignal(0)
  const [form, setForm] = createStore({
    sessionID: undefined as string | undefined,
    name: "",
    prompt: "",
    kind: "in" as WhenKind,
    value: "",
    times: "",
  })
  const [message, setMessage] = createSignal<string>()

  const [data, { refetch }] = createResource(version, async () => {
    const [schedules, sessions] = await Promise.all([
      sdk().client.schedule.list({ directory: directory() }),
      sdk().client.session.list({ directory: directory(), roots: true, limit: 100 }),
    ])
    if (schedules.error) throw schedules.error
    if (sessions.error) throw sessions.error
    return {
      schedules: (schedules.data ?? []) as ScheduleInfo[],
      sessions: (sessions.data ?? []) as Session[],
    }
  })

  const sessions = createMemo(() => data.latest?.sessions ?? [])
  const sorted = createMemo(() => sortSchedules(data.latest?.schedules ?? []))

  const reload = () => setVersion((value) => value + 1)

  const run = async (action: () => Promise<{ error?: unknown }>) => {
    setMessage(undefined)
    try {
      const result = await action()
      if (result.error) throw result.error
      reload()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error))
    }
  }

  const create = () => {
    const built = buildCreateRequest(form)
    if (built.error) {
      setMessage(built.error)
      return
    }
    void run(() => sdk().client.schedule.create({ directory: directory(), ...built.request }))
  }

  return (
    <div class="flex flex-col h-full overflow-y-auto no-scrollbar px-4 pb-10 sm:px-10 sm:pb-10">
      <div class="sticky top-0 z-10 bg-[linear-gradient(to_bottom,var(--surface-stronger-non-alpha)_calc(100%_-_24px),transparent)]">
        <div class="flex items-center justify-between gap-4 pt-6 pb-8">
          <h2 class="text-16-medium text-text-strong">{language.t("settings.tab.schedules")}</h2>
          <Button size="small" variant="secondary" onClick={reload}>
            Refresh
          </Button>
        </div>
      </div>

      <div class="flex flex-col gap-8 w-full">
        <Show when={message()}>
          <div class="text-12-regular text-text-danger">{message()}</div>
        </Show>

        <div class="flex flex-col gap-3">
          <h3 class="text-14-medium text-text-strong">Create a schedule</h3>
          <SettingsList>
            <SettingsRow title="Session" description="The session that receives the prompt when the schedule fires.">
              <div class="w-full sm:w-[260px]">
                <Select
                  options={sessions()}
                  current={sessions().find((item) => item.id === form.sessionID)}
                  value={(item) => item.id}
                  label={(item) => item.title || item.id}
                  onSelect={(item) => item && setForm("sessionID", item.id)}
                  variant="secondary"
                  size="small"
                  triggerVariant="settings"
                />
              </div>
            </SettingsRow>

            <SettingsRow title="Prompt" description="Write it with enough context to act on without this conversation.">
              <textarea
                class="w-full sm:w-[320px] min-h-20 rounded-md border border-border-weak-base bg-surface-base p-2 text-12-regular"
                value={form.prompt}
                onInput={(event) => setForm("prompt", event.currentTarget.value)}
              />
            </SettingsRow>

            <SettingsRow title="When" description="After a delay, every interval, a cron expression, or at a time.">
              <div class="flex items-center gap-2">
                <Select
                  options={KINDS}
                  current={form.kind}
                  value={(kind) => kind}
                  label={(kind) => kind}
                  onSelect={(kind) => kind && setForm("kind", kind)}
                  variant="secondary"
                  size="small"
                  triggerVariant="settings"
                />
                <div class="w-[180px]">
                  <TextField
                    label="When value"
                    hideLabel
                    type="text"
                    value={form.value}
                    onChange={(value) => setForm("value", value)}
                    placeholder={PLACEHOLDERS[form.kind]}
                  />
                </div>
              </div>
            </SettingsRow>

            <SettingsRow title="Stop after (optional)" description="Stop the schedule after this many runs.">
              <div class="w-[120px]">
                <TextField
                  label="Stop after"
                  hideLabel
                  type="text"
                  value={form.times}
                  onChange={(value) => setForm("times", value)}
                  placeholder="3"
                />
              </div>
            </SettingsRow>

            <SettingsRow title="Name (optional)" description="A short label for the list.">
              <div class="w-full sm:w-[220px]">
                <TextField
                  label="Name"
                  hideLabel
                  type="text"
                  value={form.name}
                  onChange={(value) => setForm("name", value)}
                />
              </div>
            </SettingsRow>

            <div class="flex justify-end py-3">
              <Button size="normal" variant="secondary" onClick={create} disabled={data.loading}>
                Schedule
              </Button>
            </div>
          </SettingsList>
        </div>

        <div class="flex flex-col gap-3">
          <h3 class="text-14-medium text-text-strong">Schedules</h3>
          <Show
            when={sorted().length > 0}
            fallback={
              <div class="text-12-regular text-text-weak">
                <Show when={!data.loading} fallback="Loading…">
                  No scheduled runs yet.
                </Show>
              </div>
            }
          >
            <SettingsList>
              <For each={sorted()}>
                {(item) => (
                  <SettingsRow
                    title={
                      item.name ||
                      (item.action.type === "prompt"
                        ? item.action.prompt.slice(0, 60)
                        : JSON.stringify(item.action).slice(0, 60))
                    }
                    description={`${describeWhen(item.when)} · ${describeNext(item, Date.now())} · ${item.runCount} run${
                      item.runCount === 1 ? "" : "s"
                    }${item.lastOutcome ? ` · last ${item.lastOutcome}` : ""}`}
                  >
                    <div class="flex items-center gap-2">
                      <Tag>{item.status}</Tag>
                      <Show when={item.status === "active"}>
                        <Button
                          size="small"
                          variant="secondary"
                          onClick={() =>
                            void run(() =>
                              sdk().client.schedule.pause({ directory: directory(), scheduleID: item.id }),
                            )
                          }
                        >
                          Pause
                        </Button>
                      </Show>
                      <Show when={item.status === "paused"}>
                        <Button
                          size="small"
                          variant="secondary"
                          onClick={() =>
                            void run(() =>
                              sdk().client.schedule.resume({ directory: directory(), scheduleID: item.id }),
                            )
                          }
                        >
                          Resume
                        </Button>
                      </Show>
                      <Button
                        size="small"
                        variant="ghost"
                        onClick={() =>
                          void run(() => sdk().client.schedule.remove({ directory: directory(), scheduleID: item.id }))
                        }
                      >
                        Delete
                      </Button>
                    </div>
                  </SettingsRow>
                )}
              </For>
            </SettingsList>
          </Show>
        </div>

        <Show when={data.error}>
          <div class="text-12-regular text-text-danger">
            {String(data.error instanceof Error ? data.error.message : data.error)}
          </div>
        </Show>
      </div>
    </div>
  )
}

const SettingsRow: Component<{ title: string | JSX.Element; description: string | JSX.Element; children: JSX.Element }> = (
  props,
) => {
  return (
    <div class="flex flex-wrap items-center gap-4 py-3 border-b border-border-weak-base last:border-none sm:flex-nowrap">
      <div class="flex min-w-0 flex-1 flex-col gap-0.5">
        <span class="text-14-medium text-text-strong">{props.title}</span>
        <span class="text-12-regular text-text-weak">{props.description}</span>
      </div>
      <div class="flex w-full justify-end sm:w-auto sm:shrink-0">{props.children}</div>
    </div>
  )
}
