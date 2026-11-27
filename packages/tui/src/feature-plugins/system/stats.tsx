/** @jsxImportSource @opentui/solid */
import type { SessionStatsInfo } from "@coderrupee/sdk/v2"
import type { TuiPlugin, TuiPluginApi } from "@coderrupee/plugin/tui/legacy"
import type { BuiltinTuiPlugin } from "../builtins"
import { activityCalendar } from "@coderrupee/core/util/activity-calendar"
import { TextAttributes } from "@opentui/core"
import { useTerminalDimensions } from "@opentui/solid"
import { createMemo, createResource, For, Show } from "solid-js"
import { Logo } from "../../component/logo"
import { useTheme } from "../../context/theme"
import { tint } from "../../theme"
import { statsMetrics, statsNumber, totalTokens } from "./stats-data"

const digits: Record<string, string[]> = {
  "0": ["111", "101", "101", "101", "111"],
  "1": ["010", "110", "010", "010", "111"],
  "2": ["111", "001", "111", "100", "111"],
  "3": ["111", "001", "111", "001", "111"],
  "4": ["101", "101", "111", "001", "001"],
  "5": ["111", "100", "111", "001", "111"],
  "6": ["111", "100", "111", "101", "111"],
  "7": ["111", "001", "010", "010", "010"],
  "8": ["111", "101", "111", "101", "111"],
  "9": ["111", "101", "111", "001", "111"],
  ".": ["0", "0", "0", "0", "1"],
  K: ["101", "110", "100", "110", "101"],
  M: ["10001", "11011", "10101", "10001", "10001"],
  B: ["110", "101", "110", "101", "110"],
  T: ["111", "010", "010", "010", "010"],
}

export function StatsPoster(props: { stats: SessionStatsInfo }) {
  const dimensions = useTerminalDimensions()
  const { theme } = useTheme()
  const width = () => Math.max(12, Math.min(110, dimensions().width - 8))
  const compact = () => dimensions().height < 38
  const metrics = createMemo(() => statsMetrics(props.stats))
  const number = () => statsNumber(metrics()[0].value)
  const dates = createMemo(() =>
    new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" }).formatRange(
      new Date(props.stats.range.from),
      new Date(Math.max(props.stats.range.from, props.stats.range.to - 1)),
    ),
  )
  const letters = createMemo(() => Array.from(number()).map((char) => digits[char]))
  const large = () =>
    letters().every(Boolean) && letters().reduce((sum, char) => sum + char[0].length * 2 + 2, -2) <= width()
  const calendar = createMemo(() =>
    activityCalendar({
      activity: props.stats.activity,
      from: props.stats.range.from,
      to: props.stats.range.to,
      maxWeeks: Math.floor((width() - 4) / 2),
    }),
  )
  const shades = createMemo(() => [
    theme.textMuted,
    ...[0.3, 0.5, 0.75, 1].map((alpha) => tint(theme.background, theme.primary, alpha)),
  ])

  return (
    <box width={width()} flexDirection="column" alignItems="center" flexShrink={0} gap={compact() ? 1 : 2}>
      <box width="100%" flexDirection={width() < 44 ? "column" : "row"} justifyContent="space-between">
        <text fg={theme.text} attributes={TextAttributes.BOLD}>
          coderrupee / stats
        </text>
        <text fg={theme.textMuted}>{dates()}</text>
      </box>
      <Show when={!compact()}>
        <Logo />
      </Show>
      <box alignItems="center" gap={1}>
        <Show
          when={large()}
          fallback={
            <text fg={theme.text} attributes={TextAttributes.BOLD}>
              {number()}
            </text>
          }
        >
          <box>
            <For each={[0, 1, 2, 3, 4]}>
              {(row) => (
                <text fg={theme.text} selectable={false}>
                  {letters()
                    .map((char) => char[row].replaceAll("1", "\u2588\u2588").replaceAll("0", "  "))
                    .join("  ")}
                </text>
              )}
            </For>
          </box>
        </Show>
        <text fg={theme.textMuted}>TOKENS</text>
      </box>
      <box alignItems="center">
        <text fg={theme.textMuted}>
          {"    " +
            calendar()
              .months.map((month) => (month.label.length <= month.span * 2 ? month.label : "").padEnd(month.span * 2))
              .join("")}
        </text>
        <For each={["M", "T", "W", "T", "F", "S", "S"]}>
          {(day, index) => (
            <box flexDirection="row" height={1}>
              <text fg={theme.textMuted}>{day + "   "}</text>
              <For each={calendar().weeks}>
                {(week) => (
                  <text fg={shades()[Math.max(0, week[index()].level)]} selectable={false}>
                    {week[index()].level < 0 ? "  " : week[index()].level === 0 ? "\u00b7 " : "\u25a0 "}
                  </text>
                )}
              </For>
            </box>
          )}
        </For>
        <Show when={calendar().clipped}>
          <text fg={theme.textMuted}>Your last {calendar().weeks.length} weeks</text>
        </Show>
      </box>
      <box width="100%" flexDirection="row" justifyContent="space-around">
        <For each={metrics().slice(1)}>
          {(metric) => (
            <box alignItems="center">
              <text fg={theme.text} attributes={TextAttributes.BOLD}>
                {statsNumber(metric.value)}
                {metric.label === "best streak" ? " days" : ""}
              </text>
              <text fg={theme.textMuted}>{metric.label}</text>
            </box>
          )}
        </For>
      </box>
    </box>
  )
}

const ROUTE = "stats"

function StatsPage(props: { api: TuiPluginApi; onClose: () => void }) {
  const [result] = createResource(() => {
    const now = new Date()
    return props.api.client.v2.session.stats({
      from: String(new Date(now.getFullYear(), 0, 1).getTime()),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      tools: "none",
    })
  })
  const { theme } = useTheme()

  props.api.keymap.registerLayer({
    commands: [
      {
        name: "stats.back",
        title: "back",
        keybind: "escape",
        run: props.onClose,
      },
    ],
  })

  return (
    <box width="100%" height="100%">
      <scrollbox
        flexGrow={1}
        contentOptions={{
          alignItems: "center",
          justifyContent: "center",
          minHeight: "100%",
          paddingTop: 1,
          paddingBottom: 1,
        }}
      >
        <Show
          when={result()?.data}
          fallback={<text fg={theme.error}>Could not load stats. Reopen /stats to try again.</text>}
        >
          <Show when={result()} fallback={<text fg={theme.textMuted}>Gathering your stats…</text>}>
            {(value) => <StatsPoster stats={value().data!.data} />}
          </Show>
        </Show>
      </scrollbox>
    </box>
  )
}

const tui: TuiPlugin = async (api) => {
  api.route.register([
    {
      name: ROUTE,
      render: () => <StatsPage api={api} onClose={() => api.route.navigate("home")} />,
    },
  ])

  api.keymap.registerLayer({
    commands: [
      {
        name: "stats.open",
        title: "Usage statistics",
        slashName: "stats",
        category: "System",
        namespace: "palette",
        run() {
          api.route.navigate(ROUTE)
          api.ui.dialog.clear()
        },
      },
    ],
  })
}

export default {
  id: "stats",
  tui,
} satisfies BuiltinTuiPlugin
