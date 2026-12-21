import { EOL } from "node:os"
import { DateTime } from "effect"
import { TokenUsage } from "@coderrupee/schema/token-usage"
import type { Info as SessionStatsInfo } from "@coderrupee/schema/session-stats"
import { activityCalendar } from "@coderrupee/core/util/activity-calendar"

export function statsRange(input: { days?: number; year?: number; all: boolean }) {
  const now = new Date()
  const to = now.getTime() + 1
  if (input.all) return { from: undefined, to, label: "all time" }
  if (input.days !== undefined) {
    const from = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    from.setDate(from.getDate() - Math.max(0, input.days - 1))
    return {
      from: from.getTime(),
      to,
      label: input.days === 0 || input.days === 1 ? "today" : `last ${input.days} days`,
    }
  }
  const year = input.year ?? now.getFullYear()
  return {
    from: new Date(year, 0, 1).getTime(),
    to: year === now.getFullYear() ? to : new Date(year + 1, 0, 1).getTime(),
    label: year === now.getFullYear() ? `${year} so far` : year.toString(),
  }
}

type RenderOptions = {
  label: string
  scope: string
  models: boolean
  tools: boolean
  cost: boolean
  limit: number
  color: boolean
  width: number
}

const statsColors = terminalPalette()

export function renderStats(stats: SessionStatsInfo, options: RenderOptions) {
  const rangeFrom = typeof stats.range.from === "number" ? stats.range.from : DateTime.toEpochMillis(stats.range.from)
  const rangeTo = typeof stats.range.to === "number" ? stats.range.to : DateTime.toEpochMillis(stats.range.to)
  const totalTokens = TokenUsage.total(stats.tokens)
  const toolTotals = stats.tools.mode === "none" ? undefined : stats.tools.totals
  const terminalTools = toolTotals ? toolTotals.succeeded + toolTotals.failed : 0
  const toolRate = !toolTotals || terminalTools === 0 ? undefined : (toolTotals.succeeded / terminalTools) * 100
  const primary = `1;${statsColors.primary}`
  const sessionLine = [
    metricCount(stats.sessions, "session", options.color),
    stats.subagents > 0 ? metricCount(stats.subagents, "subagent", options.color) : undefined,
  ]
    .filter((value) => value !== undefined)
    .join(" · ")
  const toolSummary = !toolTotals
    ? "tool stats unavailable"
    : toolRate === undefined
      ? "no tool calls"
      : `${style(formatPercent(toolRate), primary, options.color)} tool success`
  const details = options.models || options.tools || options.cost
  const empty = stats.sessions === 0 && stats.prompts === 0 && stats.steps === 0
  const heading = `${style("coderrupee stats", primary, options.color)} ${style(`· ${options.label} · ${options.scope}`, "2", options.color)}`
  const lines = details
    ? [style(`${options.label} · ${options.scope}`, "2", options.color)]
    : empty
      ? [heading, "", style("no activity in this range", "2", options.color), "", style("coderrupee.opraiz.com", "2", options.color)]
      : [
          heading,
          "",
          ...renderActivity(stats.activity, rangeFrom, rangeTo, options.color, options.width),
          "",
          sessionLine,
          `${metricCount(stats.prompts, "prompt", options.color)} · ${metricCount(stats.steps, "step", options.color)} · ${metricCount(totalTokens, "token", options.color)}`,
          `${toolSummary} · ${metricCount(stats.activeDays, "active day", options.color)} · best streak ${style(stats.streak.toString(), primary, options.color)} day${stats.streak === 1 ? "" : "s"}`,
          "",
          style("coderrupee.opraiz.com", "2", options.color),
        ]

  if (options.cost) lines.push(...(lines.length > 0 ? [""] : []), ...renderCost(stats))
  if (options.models) lines.push(...(lines.length > 0 ? [""] : []), ...renderModels(stats, options.limit, options.width))
  if (options.tools) lines.push(...(lines.length > 0 ? [""] : []), ...renderTools(stats, options.limit, options.width))
  return lines.join(EOL)
}

function renderActivity(
  activity: SessionStatsInfo["activity"],
  from: number,
  to: number,
  color: boolean,
  width: number,
) {
  const calendar = activityCalendar({ activity, from, to, maxWeeks: width - 4 })
  const months = calendar.months
    .map((month, index) =>
      (index === calendar.months.length - 1 || month.label.length <= month.span ? month.label : "").padEnd(month.span),
    )
    .join("")
    .trimEnd()
  const weekdays = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"]
  return [
    style(calendar.clipped ? `activity · last ${calendar.weeks.length} weeks` : "activity", `1;${statsColors.primary}`, color),
    `   ${style(months, "2", color)}`,
    ...weekdays.flatMap((label, day) => [
      `${style(label, "2", color)} ${calendar.weeks.map((week) => (week[day].level < 0 ? " " : paintActivity(week[day].level, color))).join("")}`,
      ...(day === weekdays.length - 1 ? [] : [""]),
    ]),
    "",
    `   ${style("less", "2", color)} ${[0, 1, 2, 3, 4].map((level) => paintActivity(level, color)).join("")} ${style("more", "2", color)}`,
  ]
}

function renderCost(stats: SessionStatsInfo) {
  const input = stats.tokens.input + stats.tokens.cache.read + stats.tokens.cache.write
  const cached = input === 0 ? 0 : (stats.tokens.cache.read / input) * 100
  return [
    "COST & TOKENS",
    statRow("cost", `$${stats.cost.toFixed(2)}`),
    statRow("input", formatMetricNumber(stats.tokens.input)),
    statRow("output", formatMetricNumber(stats.tokens.output)),
    statRow("reasoning", formatMetricNumber(stats.tokens.reasoning)),
    statRow("cache read", formatMetricNumber(stats.tokens.cache.read)),
    statRow("cache write", formatMetricNumber(stats.tokens.cache.write)),
    statRow("cached input", formatPercent(cached)),
  ]
}

function renderModels(stats: SessionStatsInfo, limit: number, width: number) {
  if (stats.models.length === 0) return ["MODELS", "  no model usage"]
  const models = stats.models.slice(0, limit)
  const more = stats.models.length - models.length
  if (width < 68)
    return [
      "MODELS",
      ...models.flatMap((item) => [
        truncateStat(
          `${item.model.providerID}/${item.model.id}${item.model.variant ? `#${item.model.variant}` : ""}`,
          width,
        ),
        `  ${formatMetricNumber(TokenUsage.total(item.tokens))} tokens · ${formatMetricNumber(item.steps)} steps · $${item.cost.toFixed(2)}`,
      ]),
      ...(more > 0 ? ["", `+${more.toLocaleString("en-US")} more model${more === 1 ? "" : "s"}`] : []),
    ]
  return [
    "MODELS",
    statTableHeader("model", "tokens", "steps", "cost"),
    ...models.map((item) =>
      statTableRow(
        `${item.model.providerID}/${item.model.id}${item.model.variant ? `#${item.model.variant}` : ""}`,
        formatMetricNumber(TokenUsage.total(item.tokens)),
        formatMetricNumber(item.steps),
        `$${item.cost.toFixed(2)}`,
      ),
    ),
    ...(more > 0 ? ["", `+${more.toLocaleString("en-US")} more model${more === 1 ? "" : "s"}`] : []),
  ]
}

function renderTools(stats: SessionStatsInfo, limit: number, width: number) {
  if (stats.tools.mode !== "detail") return ["TOOL RELIABILITY", "  tool details unavailable"]
  if (stats.tools.usage.length === 0) return ["TOOL RELIABILITY", "  no tool calls"]
  const tools = stats.tools.usage.slice(0, limit)
  const more = stats.tools.usage.length - tools.length
  if (width < 68)
    return [
      "TOOL RELIABILITY",
      ...tools.flatMap((tool) => {
        const terminal = tool.succeeded + tool.failed
        return [
          truncateStat(tool.name, width),
          `  ${formatMetricNumber(tool.calls)} calls · ${terminal === 0 ? "-" : formatPercent((tool.failed / terminal) * 100)} error · ${tool.durationP50 === undefined ? "-" : formatDuration(tool.durationP50)} p50`,
        ]
      }),
      "",
      `${formatMetricNumber(stats.tools.totals.succeeded + stats.tools.totals.failed)} finished calls · ${formatMetricNumber(stats.tools.totals.unfinished)} unfinished`,
      ...(more > 0 ? [`+${more.toLocaleString("en-US")} more tool${more === 1 ? "" : "s"}`] : []),
    ]
  return [
    "TOOL RELIABILITY",
    statTableHeader("tool", "calls", "error", "p50"),
    ...tools.map((tool) => {
      const terminal = tool.succeeded + tool.failed
      return statTableRow(
        tool.name,
        formatMetricNumber(tool.calls),
        terminal === 0 ? "-" : formatPercent((tool.failed / terminal) * 100),
        tool.durationP50 === undefined ? "-" : formatDuration(tool.durationP50),
      )
    }),
    "",
    `${formatMetricNumber(stats.tools.totals.succeeded + stats.tools.totals.failed)} finished calls · ${formatMetricNumber(stats.tools.totals.unfinished)} unfinished`,
    ...(more > 0 ? [`+${more.toLocaleString("en-US")} more tool${more === 1 ? "" : "s"}`] : []),
  ]
}

function statRow(label: string, value: string) {
  return `  ${label.padEnd(20)}${value}`
}

function statTableHeader(label: string, second: string, third: string, fourth: string) {
  return statTableRow(label, second, third, fourth)
}

function statTableRow(label: string, second: string, third: string, fourth: string) {
  return `${truncateStat(label, 34).padEnd(34)}${second.padStart(10)}${third.padStart(12)}${fourth.padStart(12)}`
}

function truncateStat(value: string, width: number) {
  return value.length <= width ? value : value.slice(0, width - 1) + "…"
}

function formatMetricNumber(value: number) {
  if (value >= 1_000_000_000) return `${trimDecimal(value / 1_000_000_000)}b`
  if (value >= 1_000_000) return `${trimDecimal(value / 1_000_000)}m`
  if (value >= 1_000) return `${trimDecimal(value / 1_000)}k`
  return Math.round(value).toLocaleString("en-US")
}

function trimDecimal(value: number) {
  return value.toFixed(1).replace(/\.0$/, "")
}

function formatPercent(value: number) {
  return `${value.toFixed(value >= 10 ? 1 : 2)}%`
}

function formatDuration(value: number) {
  if (value < 1_000) return `${Math.round(value)}ms`
  return `${trimDecimal(value / 1_000)}s`
}

function metricCount(value: number, noun: string, color: boolean) {
  return `${style(formatMetricNumber(value), `1;${statsColors.primary}`, color)} ${noun}${value === 1 ? "" : "s"}`
}

function style(value: string, code: string, color: boolean) {
  return color ? `\x1b[${code}m${value}\x1b[0m` : value
}

function paintActivity(level: number, color: boolean) {
  const glyph = ["·", "░", "▒", "▓", "█"][level]
  if (!color) return glyph
  if (level === 0) return `\x1b[2m${glyph}\x1b[22m`
  return `\x1b[${statsColors.activity[level - 1]}m${glyph}\x1b[39m`
}

function terminalPalette() {
  const background = Number(process.env.COLORFGBG?.split(";").at(-1))
  if (Number.isFinite(background) && background >= 7)
    return {
      primary: "38;2;59;125;216",
      activity: ["38;2;153;169;192", "38;2;122;155;200", "38;2;90;140;208", "38;2;59;125;216"],
    }
  if (Number.isFinite(background))
    return {
      primary: "38;2;250;178;131",
      activity: ["38;2;117;99;87", "38;2;161;125;102", "38;2;206;152;116", "38;2;250;178;131"],
    }
  return { primary: "36", activity: ["2;36", "36", "1;36", "1;96"] }
}
