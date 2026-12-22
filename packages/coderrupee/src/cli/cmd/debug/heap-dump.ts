import { EOL } from "node:os"
import path from "node:path"
import type { Argv } from "yargs"
import { cmd, type WithDoubleDash } from "../cmd"
import { UI } from "@/cli/ui"
import { errorMessage } from "@coderrupee/tui/util/error"
import { resolveServerConnection } from "../../server-connection"

type Args = { server?: string; directory?: string }

export const HeapDumpCommand = cmd<{}, Args>({
  command: "heap-dump",
  describe: "write a heap snapshot of a running coderrupee server",
  builder: (yargs: Argv) =>
    yargs
      .option("server", {
        type: "string",
        describe: "http://localhost:4096 - a running coderrupee server to capture",
      })
      .option("directory", {
        type: "string",
        describe: "directory to write the snapshot into instead of the server's log directory",
      }),
  handler: async (args: WithDoubleDash<Args>) => {
    let connection: Awaited<ReturnType<typeof resolveServerConnection>>
    try {
      // A fresh server has nothing worth capturing, so only an already-running one is used.
      connection = await resolveServerConnection({ server: args.server, autostart: false })
    } catch (error) {
      UI.error(errorMessage(error))
      process.exitCode = 1
      return
    }
    const directory = args.directory
      ? path.isAbsolute(args.directory)
        ? args.directory
        : path.resolve(args.directory)
      : undefined
    const url = new URL("/api/debug/heap-dump", connection.url)
    if (directory) url.searchParams.set("directory", directory)
    let response: Response
    try {
      response = await fetch(url, {
        method: "POST",
        headers: connection.headers,
      })
    } catch (error) {
      UI.error(`Could not reach ${connection.url}: ${errorMessage(error)}`)
      process.exitCode = 1
      return
    }
    if (response.status === 404) {
      UI.error(`The server at ${connection.url} does not support heap dumps. Update and restart it first.`)
      process.exitCode = 1
      return
    }
    if (!response.ok) {
      const body = await response.text().catch(() => "")
      UI.error(`Heap dump failed: HTTP ${response.status} from ${connection.url}${body ? `: ${body}` : ""}`)
      process.exitCode = 1
      return
    }
    const snapshot = (await response.json()) as {
      path?: unknown
      pid?: unknown
      memory?: {
        rss?: number
        heapTotal?: number
        heapUsed?: number
        external?: number
        arrayBuffers?: number
      }
    }
    if (typeof snapshot.path !== "string") {
      UI.error(`Unexpected response from ${connection.url}: missing snapshot path`)
      process.exitCode = 1
      return
    }
    // Older servers ignore the directory query parameter and write into their log directory.
    const style = /^([A-Za-z]:|\\\\)/.test(snapshot.path) ? path.win32 : path.posix
    if (directory !== undefined && style.join(directory, style.basename(snapshot.path)) !== snapshot.path) {
      process.stderr.write(
        "The server ignored --directory. Update and restart it to choose where snapshots go." + EOL,
      )
    }
    process.stdout.write(snapshot.path + EOL)
  },
})
