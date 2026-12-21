import { createMemo, For, Show } from "solid-js"
import { Icon } from "@coderrupee/ui/icon"
import { IconButton } from "@coderrupee/ui/icon-button"
import {
  CodeBlock,
  CodeBlockAction,
  Command,
  ComposerPill,
  LinkHandler,
  MenuItem,
  Panel,
  SettingsPage,
  Slot,
  Style,
  Theme,
  TitlebarItem,
  usePlugin,
} from "@coderrupee/plugin/gui"
import { duration } from "@coderrupee/util/duration"
import type Debug from "./index"
import type { ConsoleEntry } from "./console-log"
import { sessionInfoMetrics } from "./session-info"

export type DebugPanelView = "session" | "console"

function Row(props: { label: string; value: string | number | undefined; mono?: boolean }) {
  return (
    <div class="flex min-w-0 items-baseline gap-3 px-3 py-1 text-[12px] leading-4">
      <span class="w-28 shrink-0 text-v2-text-text-muted">{props.label}</span>
      <span class="min-w-0 flex-1 truncate text-end tabular-nums" classList={{ "font-mono": !!props.mono }} title={String(props.value ?? "")}>
        {props.value === undefined || props.value === "" ? "—" : props.value}
      </span>
    </div>
  )
}

export default function DebugPanels(props: {
  view: DebugPanelView
  logs: readonly ConsoleEntry[]
  onClearLogs: () => void
  memory?: { on: boolean; env: boolean }
  onClose: () => void
}) {
  const ctx = usePlugin<typeof Debug>()

  const metrics = createMemo(() => {
    const session = ctx.sessions.current()

    if (!session) return undefined
    const info = session.id ? session.server.data.session.get(session.id) : undefined
    const messages = session.id ? session.server.data.session.message.list(session.id) : []

    return sessionInfoMetrics({
      id: session.id,
      title: info?.title,
      directory: session.directory,
      agent: info?.agent,
      model: info?.model,
      outcome: info?.outcome,
      cost: info?.cost,
      time: info?.time,
      messages,
    })
  })

  const registries = createMemo(() => [
    { name: "commands", labels: ctx.list(Command).map((item) => item.id) },
    { name: "panels", labels: ctx.list(Panel).map((item) => item.id) },
    { name: "slots", labels: ctx.list(Slot).map((item) => item.at) },
    { name: "menu items", labels: ctx.list(MenuItem).map((item) => item.id) },
    { name: "settings pages", labels: ctx.list(SettingsPage).map((item) => item.id) },
    { name: "link handlers", labels: ctx.list(LinkHandler).map((_, index) => `#${index + 1}`) },
    { name: "titlebar items", labels: ctx.list(TitlebarItem).map((item) => item.id) },
    { name: "composer pills", labels: ctx.list(ComposerPill).map((item) => item.id) },
    { name: "code blocks", labels: ctx.list(CodeBlock).map((item) => item.languages.join("/")) },
    { name: "code block actions", labels: ctx.list(CodeBlockAction).map((item) => item.id) },
    { name: "themes", labels: ctx.list(Theme).map((item) => item.id) },
    { name: "styles", labels: ctx.list(Style).map((_, index) => `#${index + 1}`) },
  ])

  const time = (value: number) =>
    new Intl.DateTimeFormat(ctx.locale.locale(), { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(value)

  const number = (value: number | undefined) => (value === undefined ? undefined : value.toLocaleString(ctx.locale.locale()))

  return (
    <aside
      aria-label={props.view === "session" ? ctx.t("info.title") : ctx.t("console.title")}
      data-component="debug-panel"
      data-view={props.view}
      class="pointer-events-auto fixed bottom-12 right-3 z-50 flex max-h-[min(520px,calc(100vh-6rem))] w-[min(420px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-[10px] border border-v2-border-border-muted bg-v2-background-bg-base text-v2-text-text-base shadow-[var(--v2-elevation-floating)]"
    >
      <header class="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-v2-border-border-muted ps-4 pe-1.5">
        <h2 class="text-[13px] font-semibold leading-5">
          {props.view === "session" ? ctx.t("info.title") : ctx.t("console.title")}
        </h2>
        <div class="flex items-center gap-1">
          <Show when={props.view === "console" && props.logs.length > 0}>
            <button
              type="button"
              class="rounded px-1.5 py-0.5 font-mono text-[10px] uppercase text-v2-text-text-muted hover:bg-surface-raised-base hover:text-v2-text-text-base"
              onClick={() => props.onClearLogs()}
            >
              {ctx.t("console.clear")}
            </button>
          </Show>
          <IconButton
            size="small"
            variant="ghost-muted"
            icon={<Icon name="close" />}
            aria-label={ctx.t("panel.close")}
            onClick={() => props.onClose()}
          />
        </div>
      </header>
      <div class="min-h-0 flex-1 overflow-y-auto py-2" data-scrollable>
        <Show
          when={props.view === "session"}
          fallback={
            <Show
              when={props.logs.length > 0}
              fallback={<div class="px-3 py-4 text-[12px] text-v2-text-text-muted">{ctx.t("console.empty")}</div>}
            >
              <div class="flex flex-col">
                <For each={props.logs}>
                  {(entry) => (
                    <div class="flex items-start gap-2 px-3 py-0.5 font-mono text-[11px] leading-4" data-level={entry.level}>
                      <span class="shrink-0 text-v2-text-text-faint">{time(entry.time)}</span>
                      <span
                        class="w-9 shrink-0 uppercase"
                        classList={{
                          "text-v2-state-fg-danger": entry.level === "error",
                          "text-v2-state-fg-warning": entry.level === "warn",
                          "text-v2-text-text-muted": entry.level !== "error" && entry.level !== "warn",
                        }}
                      >
                        {entry.level}
                      </span>
                      <span class="min-w-0 flex-1 whitespace-pre-wrap break-words">{entry.text}</span>
                    </div>
                  )}
                </For>
              </div>
            </Show>
          }
        >
          <div class="flex flex-col gap-3">
            <section>
              <h3 class="px-3 pb-1 text-[10px] font-black uppercase tracking-[0.06em] text-v2-text-text-faint">
                {ctx.t("status.title")}
              </h3>
              <Row label={ctx.t("status.app")} value={`${ctx.app.name} ${ctx.app.version}`.trim()} />
              <Row label={ctx.t("status.channel")} value={`${ctx.app.channel} · ${ctx.app.platform}${ctx.app.packaged ? " · packaged" : ""}`} />
              <Row label={ctx.t("status.session")} value={metrics()?.id} mono />
              <Row label={ctx.t("status.titleLabel")} value={metrics()?.title} />
              <Row label={ctx.t("status.directory")} value={metrics()?.directory} mono />
              <Row label={ctx.t("status.agent")} value={metrics()?.agent} />
              <Row label={ctx.t("status.model")} value={metrics() ? [metrics()?.provider, metrics()?.model].filter(Boolean).join("/") : undefined} />
              <Row label={ctx.t("status.messages")} value={metrics() ? `${metrics()?.messages} (${metrics()?.userMessages}u / ${metrics()?.assistantMessages}a)` : undefined} />
              <Row label={ctx.t("status.toolCalls")} value={number(metrics()?.toolCalls)} />
              <Row label={ctx.t("status.tokens")} value={number(metrics()?.tokens.total)} />
              <Row label={ctx.t("status.cost")} value={metrics()?.cost === undefined ? undefined : `$${metrics()?.cost?.toFixed(4)}`} />
              <Row label={ctx.t("status.turnTime")} value={metrics()?.latestTurn.durationMs === undefined ? undefined : duration(metrics()!.latestTurn.durationMs!)} />
              <Row label={ctx.t("status.turnTps")} value={metrics()?.latestTurn.tps === undefined ? undefined : metrics()?.latestTurn.tps?.toFixed(1)} />
              <Row label={ctx.t("status.outcome")} value={metrics()?.outcome} />
              <Row
                label={ctx.t("status.memory")}
                value={
                  props.memory
                    ? ctx.t(props.memory.env ? "memory.env" : props.memory.on ? "focus.on" : "focus.off")
                    : ctx.t("status.unavailable")
                }
              />
            </section>
            <section>
              <h3 class="px-3 pb-1 text-[10px] font-black uppercase tracking-[0.06em] text-v2-text-text-faint">
                {ctx.t("registry.title")}
              </h3>
              <For each={registries()}>
                {(registry) => (
                  <div class="px-3 py-1 text-[12px] leading-4">
                    <div class="flex items-baseline justify-between gap-2">
                      <span class="text-v2-text-text-muted">{registry.name}</span>
                      <span class="tabular-nums">{registry.labels.length}</span>
                    </div>
                    <Show when={registry.labels.length > 0}>
                      <div class="truncate font-mono text-[11px] text-v2-text-text-faint" title={registry.labels.join(", ")}>
                        {registry.labels.join(", ")}
                      </div>
                    </Show>
                  </div>
                )}
              </For>
            </section>
          </div>
        </Show>
      </div>
    </aside>
  )
}
