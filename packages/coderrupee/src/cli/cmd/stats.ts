import { DateTime, Effect } from "effect"
import { EOL } from "node:os"
import { CliError, effectCmd, fail } from "../effect-cmd"
import { Session } from "@/session/session"
import { NotFoundError } from "@/storage/storage"
import { Database } from "@coderrupee/core/database/database"
import { SessionTable } from "@coderrupee/core/session/sql"
import { Project } from "@/project/project"
import { InstanceRef } from "@/effect/instance-ref"
import { Provider } from "@/provider/provider"
import { cacheSavings } from "@/session/usage"
import { renderDashboard } from "./stats-dashboard"
import { call, owner } from "./control-api"
import { SessionStats as CoreSessionStats } from "@coderrupee/core/session/stats"
import { renderStats, statsRange } from "./stats-render"

export { renderStats, statsRange } from "./stats-render"

interface SessionStats {
  totalSessions: number
  totalMessages: number
  totalCost: number
  cacheSavings: number
  totalTokens: {
    input: number
    output: number
    reasoning: number
    cache: {
      read: number
      write: number
    }
  }
  toolUsage: Record<string, number>
  projectUsage: Record<string, { sessions: number; cost: number; tokens: { input: number; output: number; cache: { read: number; write: number } } }>
  /** One row per day, project and model, shaped for the control API. */
  spendRows: { day: string; project: string; model: string; cost: number; cacheSavings: number; input: number; output: number; cacheRead: number; cacheWrite: number }[]
  modelUsage: Record<
    string,
    {
      messages: number
      tokens: {
        input: number
        output: number
        cache: {
          read: number
          write: number
        }
      }
      cost: number
      cacheSavings: number
    }
  >
  dateRange: {
    earliest: number
    latest: number
  }
  days: number
  costPerDay: number
  tokensPerSession: number
  medianTokensPerSession: number
}

export const StatsCommand = effectCmd({
  command: "stats",
  describe: "show token usage and cost statistics",
  builder: (yargs) =>
    yargs
      .option("days", {
        describe: "show the last N days; 0 means today",
        type: "number",
      })
      .option("year", {
        describe: "show a calendar year",
        type: "number",
      })
      .option("all", {
        describe: "show lifetime statistics",
        type: "boolean",
        default: false,
      })
      .option("tools", {
        describe: "show tool reliability",
        type: "boolean",
        default: false,
      })
      .option("models", {
        describe: "show model usage",
        type: "boolean",
        default: false,
      })
      .option("cost", {
        describe: "show cost and token details",
        type: "boolean",
        default: false,
      })
      .option("full", {
        describe: "show every detailed section",
        type: "boolean",
        default: false,
      })
      .option("limit", {
        describe: "number of rows in detailed sections",
        type: "number",
        default: 5,
      })
      .option("json", {
        describe: "output statistics as JSON",
        type: "boolean",
        default: false,
      })
      .option("project", {
        describe: 'filter by project ID, or use "." for the current project',
        type: "string",
      })
      .option("push", {
        describe: "upload these numbers to the team dashboard (needs CODERRUPEE_SERVICE_TOKEN)",
        type: "boolean",
      })
      .option("owner", { describe: "who the numbers belong to (default: CODERRUPEE_OWNER)", type: "string" })
      .option("serve", {
        describe: "serve the dashboard on http://127.0.0.1:<port> instead of printing it",
        type: "boolean",
      })
      .option("port", {
        describe: "port for --serve (default: 7777)",
        type: "number",
      }),
  handler: Effect.fn("Cli.stats")(function* (args) {
    const ctx = yield* InstanceRef
    if (!ctx) return
    const days = args.days
    const year = args.year
    if ([days !== undefined, year !== undefined, args.all].filter(Boolean).length > 1) {
      return yield* fail("--days, --year, and --all cannot be combined")
    }
    if (days !== undefined && (!Number.isInteger(days) || days < 0)) {
      return yield* fail("--days must be a non-negative integer")
    }
    if (year !== undefined && (!Number.isInteger(year) || year < 1970 || year > 9999)) {
      return yield* fail("--year must be a four-digit year")
    }
    const limit = args.limit ?? 5
    if (!Number.isInteger(limit) || limit < 1) return yield* fail("--limit must be a positive integer")
    const projectID = args.project === "." || args.project === "" ? ctx.project.id : args.project

    if (args.serve || args.push) {
      const legacyDays = args.all
        ? undefined
        : year !== undefined
          ? Math.max(1, Math.ceil((Date.now() - new Date(year, 0, 1).getTime()) / 86_400_000))
          : days
      const stats = yield* aggregateSessionStats(
        legacyDays,
        args.project === "." ? "" : args.project,
        ctx.project,
      )
      if (args.push) {
        const body = yield* Effect.promise(() =>
          call("/api/spend", {
            method: "POST",
            body: { rows: stats.spendRows.map((row) => ({ ...row, owner: owner(args.owner) })) },
          }),
        )

        if (typeof body.rows !== "number") return yield* fail(`Control API did not confirm the pushed rows: ${JSON.stringify(body)}`)
        console.log(`Pushed ${body.rows} row(s) as ${owner(args.owner)}.`)
        return
      }
      if (args.serve) return yield* Effect.promise(() => serve(stats, args.port ?? 7777))
      displayStats(stats, undefined, args.models || args.full ? Infinity : undefined)
      return
    }

    const range = statsRange({ days, year, all: args.all })
    const details = args.models || args.tools || args.cost || args.full
    const toolsMode: "none" | "summary" | "detail" =
      args.json || args.tools || args.full ? "detail" : details ? "none" : "summary"
    const stats = yield* CoreSessionStats.get({
      from: range.from,
      to: range.to,
      projectID,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      tools: toolsMode,
    }).pipe(
      Effect.mapError((error) =>
        new CliError({
          message: `Invalid stats range: ${error.from} is not before ${error.to}`,
        }),
      ),
    )
    const rangeFrom = DateTime.toEpochMillis(stats.range.from)
    const rangeTo = DateTime.toEpochMillis(stats.range.to)
    const output = args.json
      ? JSON.stringify({ ...stats, range: { from: rangeFrom, to: rangeTo } }, null, 2)
      : renderStats(stats, {
          label: range.label,
          scope: args.project === undefined ? "all projects" : args.project === "." || args.project === "" ? "current project" : "selected project",
          models: args.models || args.full,
          tools: args.tools || args.full,
          cost: args.cost || args.full,
          limit,
          color: Boolean(process.stdout.isTTY && process.env.NO_COLOR === undefined),
          width: process.stdout.columns ?? 80,
        })
    process.stdout.write(output + EOL)
  }),
})

const getAllSessions = Effect.fnUntraced(function* () {
  const { db } = yield* Database.Service
  return (yield* db.select().from(SessionTable).all().pipe(Effect.orDie)).map((row) => Session.fromRow(row))
})

const aggregateSessionStats = Effect.fn("Cli.stats.aggregate")(function* (
  days?: number,
  projectFilter?: string,
  currentProject?: Project.Info,
) {
  const svc = yield* Session.Service
  const provider = yield* Provider.Service
  const listed = yield* provider.list()
  const sessions = yield* getAllSessions()
  const MS_IN_DAY = 24 * 60 * 60 * 1000

  const cutoffTime = (() => {
    if (days === undefined) return 0
    if (days === 0) {
      const now = new Date()
      now.setHours(0, 0, 0, 0)
      return now.getTime()
    }
    return Date.now() - days * MS_IN_DAY
  })()

  const windowDays = (() => {
    if (days === undefined) return
    if (days === 0) return 1
    return days
  })()

  let filteredSessions = cutoffTime > 0 ? sessions.filter((session) => session.time.updated >= cutoffTime) : sessions

  if (projectFilter !== undefined) {
    if (projectFilter === "") {
      if (!currentProject) throw new Error("currentProject required when projectFilter is empty string")
      filteredSessions = filteredSessions.filter((session) => session.projectID === currentProject.id)
    } else {
      filteredSessions = filteredSessions.filter((session) => session.projectID === projectFilter)
    }
  }

  const stats: SessionStats = {
    totalSessions: filteredSessions.length,
    totalMessages: 0,
    totalCost: 0,
    cacheSavings: 0,
    totalTokens: {
      input: 0,
      output: 0,
      reasoning: 0,
      cache: {
        read: 0,
        write: 0,
      },
    },
    toolUsage: {},
    projectUsage: {},
    spendRows: [],
    modelUsage: {},
    dateRange: {
      earliest: Date.now(),
      latest: Date.now(),
    },
    days: 0,
    costPerDay: 0,
    tokensPerSession: 0,
    medianTokensPerSession: 0,
  }

  if (filteredSessions.length > 1000) {
    console.log(`Large dataset detected (${filteredSessions.length} sessions). This may take a while...`)
  }

  if (filteredSessions.length === 0) {
    stats.days = windowDays ?? 0
    return stats
  }

  let earliestTime = Date.now()
  let latestTime = 0

  const sessionTotalTokens: number[] = []

  const results = yield* Effect.forEach(
    filteredSessions,
    (session) =>
      Effect.gen(function* () {
        const messages = yield* svc
          .messages({ sessionID: session.id })
          .pipe(Effect.catchIf(NotFoundError.isInstance, () => Effect.succeed([])))

        const sessionCost = session.cost ?? 0
        const sessionTokens = session.tokens ?? { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } }
        let sessionToolUsage: Record<string, number> = {}
        let sessionModelUsage: Record<
          string,
          {
            messages: number
            tokens: { input: number; output: number; cache: { read: number; write: number } }
            cost: number
            cacheSavings: number
          }
        > = {}

        for (const message of messages) {
          if (message.info.role === "assistant") {
            const modelKey = `${message.info.providerID}/${message.info.modelID}`
            if (!sessionModelUsage[modelKey]) {
              sessionModelUsage[modelKey] = {
                messages: 0,
                tokens: { input: 0, output: 0, cache: { read: 0, write: 0 } },
                cost: 0,
                cacheSavings: 0,
              }
            }
            sessionModelUsage[modelKey].messages++
            sessionModelUsage[modelKey].cost += message.info.cost || 0

            if (message.info.tokens) {
              sessionModelUsage[modelKey].tokens.input += message.info.tokens.input || 0
              sessionModelUsage[modelKey].tokens.output +=
                (message.info.tokens.output || 0) + (message.info.tokens.reasoning || 0)
              sessionModelUsage[modelKey].tokens.cache.read += message.info.tokens.cache?.read || 0
              sessionModelUsage[modelKey].tokens.cache.write += message.info.tokens.cache?.write || 0

              // A model that left the catalog has no price to compare against, so it saves nothing here.
              const price = listed[message.info.providerID]?.models[message.info.modelID]?.cost
              if (price) {
                sessionModelUsage[modelKey].cacheSavings += cacheSavings(message.info.tokens.cache?.read || 0, price)
              }
            }
          }

          for (const part of message.parts) {
            if (part.type === "tool" && part.tool) {
              sessionToolUsage[part.tool] = (sessionToolUsage[part.tool] || 0) + 1
            }
          }
        }

        return {
          messageCount: messages.length,
          sessionCost,
          sessionTokens,
          sessionTotalTokens:
            sessionTokens.input +
            sessionTokens.output +
            sessionTokens.reasoning +
            sessionTokens.cache.read +
            sessionTokens.cache.write,
          sessionToolUsage,
          sessionModelUsage,
          projectID: session.projectID,
          day: new Date(session.time.updated).toISOString().slice(0, 10),
          earliestTime: cutoffTime > 0 ? session.time.updated : session.time.created,
          latestTime: session.time.updated,
        }
      }),
    { concurrency: 20 },
  )

  for (const result of results) {
    earliestTime = Math.min(earliestTime, result.earliestTime)
    latestTime = Math.max(latestTime, result.latestTime)
    sessionTotalTokens.push(result.sessionTotalTokens)

    stats.totalMessages += result.messageCount
    stats.totalCost += result.sessionCost
    stats.totalTokens.input += result.sessionTokens.input
    stats.totalTokens.output += result.sessionTokens.output
    stats.totalTokens.reasoning += result.sessionTokens.reasoning
    stats.totalTokens.cache.read += result.sessionTokens.cache.read
    stats.totalTokens.cache.write += result.sessionTokens.cache.write

    for (const [tool, count] of Object.entries(result.sessionToolUsage)) {
      stats.toolUsage[tool] = (stats.toolUsage[tool] || 0) + count
    }

    for (const [model, usage] of Object.entries(result.sessionModelUsage)) {
      stats.spendRows.push({
        day: result.day,
        project: result.projectID,
        model,
        cost: usage.cost,
        cacheSavings: usage.cacheSavings,
        input: usage.tokens.input,
        output: usage.tokens.output,
        cacheRead: usage.tokens.cache.read,
        cacheWrite: usage.tokens.cache.write,
      })
    }

    const project = (stats.projectUsage[result.projectID] ??= {
      sessions: 0,
      cost: 0,
      tokens: { input: 0, output: 0, cache: { read: 0, write: 0 } },
    })
    project.sessions += 1
    project.cost += result.sessionCost
    project.tokens.input += result.sessionTokens.input
    project.tokens.output += result.sessionTokens.output
    project.tokens.cache.read += result.sessionTokens.cache.read
    project.tokens.cache.write += result.sessionTokens.cache.write

    for (const [model, usage] of Object.entries(result.sessionModelUsage)) {
      if (!stats.modelUsage[model]) {
        stats.modelUsage[model] = {
          messages: 0,
          tokens: { input: 0, output: 0, cache: { read: 0, write: 0 } },
          cost: 0,
          cacheSavings: 0,
        }
      }
      stats.modelUsage[model].messages += usage.messages
      stats.modelUsage[model].tokens.input += usage.tokens.input
      stats.modelUsage[model].tokens.output += usage.tokens.output
      stats.modelUsage[model].tokens.cache.read += usage.tokens.cache.read
      stats.modelUsage[model].tokens.cache.write += usage.tokens.cache.write
      stats.modelUsage[model].cost += usage.cost
      stats.modelUsage[model].cacheSavings += usage.cacheSavings
      stats.cacheSavings += usage.cacheSavings
    }
  }

  const rangeDays = Math.max(1, Math.ceil((latestTime - earliestTime) / MS_IN_DAY))
  const effectiveDays = windowDays ?? rangeDays
  stats.dateRange = {
    earliest: earliestTime,
    latest: latestTime,
  }
  stats.days = effectiveDays
  stats.costPerDay = stats.totalCost / effectiveDays
  const totalTokens =
    stats.totalTokens.input +
    stats.totalTokens.output +
    stats.totalTokens.reasoning +
    stats.totalTokens.cache.read +
    stats.totalTokens.cache.write
  stats.tokensPerSession = filteredSessions.length > 0 ? totalTokens / filteredSessions.length : 0
  sessionTotalTokens.sort((a, b) => a - b)
  const mid = Math.floor(sessionTotalTokens.length / 2)
  stats.medianTokensPerSession =
    sessionTotalTokens.length === 0
      ? 0
      : sessionTotalTokens.length % 2 === 0
        ? (sessionTotalTokens[mid - 1] + sessionTotalTokens[mid]) / 2
        : sessionTotalTokens[mid]

  return stats
})

export function displayStats(stats: SessionStats, toolLimit?: number, modelLimit?: number) {
  const width = 56

  function renderRow(label: string, value: string): string {
    const availableWidth = width - 1
    const paddingNeeded = availableWidth - label.length - value.length
    const padding = Math.max(0, paddingNeeded)
    return `│${label}${" ".repeat(padding)}${value} │`
  }

  // Overview section
  console.log("┌────────────────────────────────────────────────────────┐")
  console.log("│                       OVERVIEW                         │")
  console.log("├────────────────────────────────────────────────────────┤")
  console.log(renderRow("Sessions", stats.totalSessions.toLocaleString()))
  console.log(renderRow("Messages", stats.totalMessages.toLocaleString()))
  console.log(renderRow("Days", stats.days.toString()))
  console.log("└────────────────────────────────────────────────────────┘")
  console.log()

  // Cost & Tokens section
  console.log("┌────────────────────────────────────────────────────────┐")
  console.log("│                    COST & TOKENS                       │")
  console.log("├────────────────────────────────────────────────────────┤")
  const cost = isNaN(stats.totalCost) ? 0 : stats.totalCost
  const costPerDay = isNaN(stats.costPerDay) ? 0 : stats.costPerDay
  const tokensPerSession = isNaN(stats.tokensPerSession) ? 0 : stats.tokensPerSession
  console.log(renderRow("Total Cost", `$${cost.toFixed(2)}`))
  console.log(renderRow("Avg Cost/Day", `$${costPerDay.toFixed(2)}`))
  console.log(renderRow("Avg Tokens/Session", formatNumber(Math.round(tokensPerSession))))
  const medianTokensPerSession = isNaN(stats.medianTokensPerSession) ? 0 : stats.medianTokensPerSession
  console.log(renderRow("Median Tokens/Session", formatNumber(Math.round(medianTokensPerSession))))
  console.log(renderRow("Input", formatNumber(stats.totalTokens.input)))
  console.log(renderRow("Output", formatNumber(stats.totalTokens.output)))
  console.log(renderRow("Cache Read", formatNumber(stats.totalTokens.cache.read)))
  console.log(renderRow("Cache Write", formatNumber(stats.totalTokens.cache.write)))
  console.log(renderRow("Cache Savings", `$${stats.cacheSavings.toFixed(2)}`))
  console.log("└────────────────────────────────────────────────────────┘")
  console.log()

  // Model Usage section
  if (modelLimit !== undefined && Object.keys(stats.modelUsage).length > 0) {
    const sortedModels = Object.entries(stats.modelUsage).sort(([, a], [, b]) => b.messages - a.messages)
    const modelsToDisplay = modelLimit === Infinity ? sortedModels : sortedModels.slice(0, modelLimit)

    console.log("┌────────────────────────────────────────────────────────┐")
    console.log("│                      MODEL USAGE                       │")
    console.log("├────────────────────────────────────────────────────────┤")

    for (const [model, usage] of modelsToDisplay) {
      console.log(`│ ${model.padEnd(54)} │`)
      console.log(renderRow("  Messages", usage.messages.toLocaleString()))
      console.log(renderRow("  Input Tokens", formatNumber(usage.tokens.input)))
      console.log(renderRow("  Output Tokens", formatNumber(usage.tokens.output)))
      console.log(renderRow("  Cache Read", formatNumber(usage.tokens.cache.read)))
      console.log(renderRow("  Cache Write", formatNumber(usage.tokens.cache.write)))
      console.log(renderRow("  Cost", `$${usage.cost.toFixed(4)}`))
      console.log(renderRow("  Cache Savings", `$${usage.cacheSavings.toFixed(4)}`))
      console.log("├────────────────────────────────────────────────────────┤")
    }
    // Remove last separator and add bottom border
    process.stdout.write("\x1B[1A") // Move up one line
    console.log("└────────────────────────────────────────────────────────┘")
  }
  console.log()

  // Tool Usage section
  if (Object.keys(stats.toolUsage).length > 0) {
    const sortedTools = Object.entries(stats.toolUsage).sort(([, a], [, b]) => b - a)
    const toolsToDisplay = toolLimit ? sortedTools.slice(0, toolLimit) : sortedTools

    console.log("┌────────────────────────────────────────────────────────┐")
    console.log("│                      TOOL USAGE                        │")
    console.log("├────────────────────────────────────────────────────────┤")

    const maxCount = Math.max(...toolsToDisplay.map(([, count]) => count))
    const totalToolUsage = Object.values(stats.toolUsage).reduce((a, b) => a + b, 0)

    for (const [tool, count] of toolsToDisplay) {
      const barLength = Math.max(1, Math.floor((count / maxCount) * 20))
      const bar = "█".repeat(barLength)
      const percentage = ((count / totalToolUsage) * 100).toFixed(1)

      const maxToolLength = 18
      const truncatedTool = tool.length > maxToolLength ? tool.substring(0, maxToolLength - 2) + ".." : tool
      const toolName = truncatedTool.padEnd(maxToolLength)

      const content = ` ${toolName} ${bar.padEnd(20)} ${count.toString().padStart(3)} (${percentage.padStart(4)}%)`
      const padding = Math.max(0, width - content.length - 1)
      console.log(`│${content}${" ".repeat(padding)} │`)
    }
    console.log("└────────────────────────────────────────────────────────┘")
  }
  console.log()
}

function formatNumber(num: number): string {
  if (num >= 1000000) {
    return (num / 1000000).toFixed(1) + "M"
  } else if (num >= 1000) {
    return (num / 1000).toFixed(1) + "K"
  }
  return num.toString()
}

/** Serves the same numbers as JSON at `/api/stats` and as a page at `/`, until the process is stopped. */
function serve(stats: SessionStats, port: number) {
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port,
    fetch(request) {
      const url = new URL(request.url)

      if (url.pathname === "/api/stats")
        return Response.json({
          sessions: stats.totalSessions,
          messages: stats.totalMessages,
          cost: stats.totalCost,
          cacheSavings: stats.cacheSavings,
          days: stats.days,
          costPerDay: stats.costPerDay,
          tokens: stats.totalTokens,
          models: stats.modelUsage,
          projects: stats.projectUsage,
        })

      if (url.pathname !== "/") return new Response("Not found", { status: 404 })

      return new Response(renderDashboard(stats), { headers: { "content-type": "text/html; charset=utf-8" } })
    },
  })

  console.log(`CoderRupee spend on http://127.0.0.1:${server.port} (Ctrl+C to stop)`)

  // The command returns once the snapshot is served, so hold the process open until the user stops it.
  return new Promise<void>(() => {})
}
