import { EOL } from "node:os"
import { Effect } from "effect"
import { effectCmd } from "../../effect-cmd"
import { resolveServerConnection } from "../../server-connection"

type AgentRow = {
  id?: string
  name?: string
  mode?: string
  description?: string
}

export function formatAgentTable(agents: readonly AgentRow[]) {
  if (!agents.length) return "No agents found"
  const rows = agents.map((agent) => ({
    id: String(agent.id ?? agent.name ?? "-"),
    mode: String(agent.mode ?? "-"),
    description: String(agent.description ?? ""),
  }))
  const idWidth = Math.max(2, ...rows.map((row) => row.id.length))
  const modeWidth = Math.max(4, ...rows.map((row) => row.mode.length))
  return [
    `${"ID".padEnd(idWidth)}  ${"MODE".padEnd(modeWidth)}  DESCRIPTION`,
    ...rows.map((row) => `${row.id.padEnd(idWidth)}  ${row.mode.padEnd(modeWidth)}  ${row.description}`),
  ].join(EOL)
}

export const DebugAgentsCommand = effectCmd({
  command: "agents",
  describe: "list all agents from the running server",
  instance: false,
  builder: (yargs) =>
    yargs.option("format", {
      type: "string",
      choices: ["json", "table"],
      default: "json",
      describe: "output format",
    }),
  handler: (args) =>
    Effect.gen(function* () {
      const connection = yield* Effect.tryPromise(() => resolveServerConnection())
      const url = new URL("/api/agent", connection.url)
      url.searchParams.set("location[directory]", process.cwd())
      const response = yield* Effect.tryPromise(() => fetch(url, { headers: connection.headers }))
      if (!response.ok) {
        const text = yield* Effect.promise(() => response.text().catch(() => ""))
        return yield* Effect.fail(new Error(`Failed to list agents: HTTP ${response.status}${text ? ` ${text}` : ""}`))
      }
      const body = (yield* Effect.promise(() => response.json())) as { data?: AgentRow[] } | AgentRow[]
      const agents = (Array.isArray(body) ? body : (body.data ?? [])).toSorted((a, b) =>
        String(a.id ?? a.name ?? "").localeCompare(String(b.id ?? b.name ?? "")),
      )
      process.stdout.write(
        (args.format === "table" ? formatAgentTable(agents) : JSON.stringify(agents, null, 2)) + EOL,
      )
    }).pipe(
      Effect.catch((error) =>
        Effect.sync(() => {
          process.stderr.write((error instanceof Error ? error.message : String(error)) + EOL)
          process.exitCode = 1
        }),
      ),
    ),
})
