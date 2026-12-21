import type { Argv } from "yargs"
import { Effect } from "effect"
import { cmd, type WithDoubleDash } from "./cmd"
import { effectCmd, fail } from "../effect-cmd"
import { Session } from "@/session/session"
import { SessionID } from "../../session/schema"
import { UI } from "../ui"
import { Locale } from "@/util/locale"
import { Flag } from "@coderrupee/core/flag/flag"
import { Filesystem } from "@/util/filesystem"
import { Process } from "@/util/process"
import { NotFoundError } from "@/storage/storage"
import { ServerAuth } from "@/server/auth"
import { errorMessage } from "@coderrupee/tui/util/error"
import { EOL } from "os"
import path from "path"
import { which } from "@coderrupee/core/util/which"
import { ExportCommand } from "./export"
import { ImportCommand } from "./import"

function pagerCmd(): string[] {
  const lessOptions = ["-R", "-S"]
  if (process.platform !== "win32") {
    return ["less", ...lessOptions]
  }

  // user could have less installed via other options
  const lessOnPath = which("less")
  if (lessOnPath) {
    if (Filesystem.stat(lessOnPath)?.size) return [lessOnPath, ...lessOptions]
  }

  if (Flag.CODERRUPEE_GIT_BASH_PATH) {
    const less = path.join(Flag.CODERRUPEE_GIT_BASH_PATH, "..", "..", "usr", "bin", "less.exe")
    if (Filesystem.stat(less)?.size) return [less, ...lessOptions]
  }

  const git = which("git")
  if (git) {
    const less = path.join(git, "..", "..", "usr", "bin", "less.exe")
    if (Filesystem.stat(less)?.size) return [less, ...lessOptions]
  }

  // Fall back to Windows built-in more (via cmd.exe)
  return ["cmd", "/c", "more"]
}

export const SessionCommand = cmd({
  command: "session",
  describe: "manage sessions",
  builder: (yargs: Argv) =>
    yargs
      .command(SessionListCommand)
      .command(SessionDeleteCommand)
      .command({ ...ExportCommand, command: "export [sessionID]" })
      .command({ ...ImportCommand, command: "import <file>" })
      .demandCommand(),
  async handler() {},
})

// Loose shape both legacy V1 infos and attach (V2 wire) rows satisfy.
type FormattableSession = {
  id: string
  title: string
  time: { created: number; updated: number }
  projectID: string
  directory: string
}

async function printSessionList(output: string, paginate: boolean) {
  if (!paginate) {
    console.log(output)
    return
  }
  const proc = Process.spawn(pagerCmd(), {
    stdin: "pipe",
    stdout: "inherit",
    stderr: "inherit",
  })

  if (!proc.stdin) {
    console.log(output)
    return
  }

  proc.stdin.write(output)
  proc.stdin.end()
  await proc.exited
}

async function fetchServer(server: string, input: string | URL, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(input, { ...init, headers: { ...ServerAuth.headers(), ...init?.headers } })
  } catch (error) {
    throw new Error(`Could not reach ${server}: ${errorMessage(error)}`)
  }
}

// /api/session list rows decoded off the wire (times arrive as epoch millis).
type AttachSession = {
  id: string
  title: string
  parentID?: string
  time: { created: number; updated: number }
  projectID: string
  location: { directory: string }
}

async function attachSessionList(args: { server: string; maxCount?: number; format?: string }) {
  const url = new URL("/api/session", args.server)
  url.searchParams.set("directory", process.cwd())
  url.searchParams.set("limit", String(args.maxCount ?? 100))
  url.searchParams.set("order", "desc")

  let response: Response
  try {
    response = await fetchServer(args.server, url)
  } catch (error) {
    UI.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
    return
  }
  if (!response.ok) {
    UI.error(`Session list failed: HTTP ${response.status} from ${args.server}`)
    process.exitCode = 1
    return
  }

  const page = (await response.json()) as { data?: AttachSession[] }
  // No parentID query filter server-side; keep only top-level sessions.
  const sessions: FormattableSession[] = (page.data ?? [])
    .filter((session) => !session.parentID)
    .map((session) => ({
      id: session.id,
      title: session.title,
      time: session.time,
      projectID: session.projectID,
      directory: session.location.directory,
    }))

  if (sessions.length === 0) return

  const output = args.format === "json" ? formatSessionJSON(sessions) : formatSessionTable(sessions)
  await printSessionList(output, process.stdout.isTTY && !args.maxCount && args.format !== "json")
}
async function attachSessionDelete(server: string, sessionID: string) {
  let response: Response
  try {
    response = await fetchServer(server, new URL(`/api/session/${encodeURIComponent(sessionID)}`, server), {
      method: "DELETE",
    })
  } catch (error) {
    UI.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
    return
  }
  if (response.status === 404) {
    UI.error(`Session not found: ${sessionID}`)
    process.exitCode = 1
    return
  }
  if (!response.ok) {
    UI.error(`Session delete failed: HTTP ${response.status} from ${server}`)
    process.exitCode = 1
    return
  }
  UI.println(UI.Style.TEXT_SUCCESS_BOLD + `Session ${sessionID} deleted` + UI.Style.TEXT_NORMAL)
}

// Keys stay kebab-case to match the shared builder's inferred yargs shape.
type ListArgs = { "max-count"?: number | undefined; format?: string | undefined; server?: string | undefined }

const listBuilder = (yargs: Argv) =>
  yargs
    .option("max-count", {
      alias: "n",
      describe: "limit to N most recent sessions",
      type: "number",
    })
    .option("format", {
      describe: "output format",
      type: "string",
      choices: ["table", "json"],
      default: "table",
    })
    .option("server", {
      describe: "attach to a running coderrupee server (http://localhost:4096) instead of the local instance",
      type: "string",
    })

const LegacyListCommand = effectCmd({
  command: "list",
  describe: "list sessions",
  builder: listBuilder,
  handler: Effect.fn("Cli.session.list")(function* (args) {
    const sessions = yield* Session.Service.use((svc) => svc.list({ roots: true, limit: args["max-count"] }))

    if (sessions.length === 0) return

    const output = args.format === "json" ? formatSessionJSON(sessions) : formatSessionTable(sessions)

    const shouldPaginate = process.stdout.isTTY && !args["max-count"] && args.format === "table"

    yield* Effect.promise(() => printSessionList(output, shouldPaginate))
  }),
})

export const SessionListCommand = cmd<{}, ListArgs>({
  command: "list",
  describe: "list sessions",
  builder: listBuilder,
  async handler(rawArgs) {
    const args = rawArgs as unknown as WithDoubleDash<ListArgs>
    if (args.server) {
      await attachSessionList({ server: args.server, maxCount: args["max-count"], format: args.format })
      return
    }
    await LegacyListCommand.handler!(args as never)
  },
})

type DeleteArgs = { sessionID: string; server?: string | undefined }

const LegacyDeleteCommand = effectCmd({
  command: "delete <sessionID>",
  describe: "delete a session",
  builder: (yargs) =>
    yargs
      .positional("sessionID", {
        describe: "session ID to delete",
        type: "string",
        demandOption: true,
      })
      .option("server", {
        describe: "attach to a running coderrupee server (http://localhost:4096) instead of the local instance",
        type: "string",
      }),
  handler: Effect.fn("Cli.session.delete")(function* (args) {
    const svc = yield* Session.Service
    const sessionID = SessionID.make(args.sessionID)
    yield* svc
      .remove(sessionID)
      .pipe(Effect.catchIf(NotFoundError.isInstance, () => fail(`Session not found: ${args.sessionID}`)))
    UI.println(UI.Style.TEXT_SUCCESS_BOLD + `Session ${args.sessionID} deleted` + UI.Style.TEXT_NORMAL)
  }),
})

export const SessionDeleteCommand = cmd<{}, DeleteArgs>({
  command: "delete <sessionID>",
  describe: "delete a session",
  builder: (yargs) =>
    yargs
      .positional("sessionID", {
        describe: "session ID to delete",
        type: "string",
        demandOption: true,
      })
      .option("server", {
        describe: "attach to a running coderrupee server (http://localhost:4096) instead of the local instance",
        type: "string",
      }),
  async handler(rawArgs) {
    const args = rawArgs as unknown as WithDoubleDash<DeleteArgs>
    if (args.server) {
      await attachSessionDelete(args.server, args.sessionID)
      return
    }
    await LegacyDeleteCommand.handler!(args as never)
  },
})

function formatSessionTable(sessions: FormattableSession[]): string {
  const lines: string[] = []

  const maxIdWidth = Math.max(20, ...sessions.map((s) => s.id.length))
  const maxTitleWidth = Math.max(25, ...sessions.map((s) => s.title.length))

  const header = `Session ID${" ".repeat(maxIdWidth - 10)}  Title${" ".repeat(maxTitleWidth - 5)}  Updated`
  lines.push(header)
  lines.push("─".repeat(header.length))
  for (const session of sessions) {
    const truncatedTitle = Locale.truncate(session.title, maxTitleWidth)
    const timeStr = Locale.todayTimeOrDateTime(session.time.updated)
    const line = `${session.id.padEnd(maxIdWidth)}  ${truncatedTitle.padEnd(maxTitleWidth)}  ${timeStr}`
    lines.push(line)
  }

  return lines.join(EOL)
}

function formatSessionJSON(sessions: FormattableSession[]): string {
  const jsonData = sessions.map((session) => ({
    id: session.id,
    title: session.title,
    updated: session.time.updated,
    created: session.time.created,
    projectId: session.projectID,
    directory: session.directory,
  }))
  return JSON.stringify(jsonData, null, 2)
}
