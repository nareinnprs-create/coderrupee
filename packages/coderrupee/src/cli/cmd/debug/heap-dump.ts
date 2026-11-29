import { EOL } from "os"
import type { Argv } from "yargs"
import { cmd, type WithDoubleDash } from "../cmd"
import { UI } from "@/cli/ui"
import { errorMessage } from "@coderrupee/tui/util/error"
import { ServerAuth } from "@/server/auth"

type Args = { server?: string }

export const HeapDumpCommand = cmd<{}, Args>({
  command: "heap-dump",
  describe: "write a heap snapshot of a running coderrupee server",
  builder: (yargs: Argv) =>
    yargs.option("server", {
      type: "string",
      describe: "http://localhost:4096 - a running coderrupee server to capture",
    }),
  handler: async (args: WithDoubleDash<Args>) => {
    if (!args.server) {
      UI.error("No server specified. Pass --server <url> pointing at a running coderrupee server.")
      process.exitCode = 1
      return
    }
    let response: Response
    try {
      response = await fetch(new URL("/api/debug/heap-dump", args.server).href, {
        method: "POST",
        headers: ServerAuth.headers(),
      })
    } catch (error) {
      UI.error(`Could not reach ${args.server}: ${errorMessage(error)}`)
      process.exitCode = 1
      return
    }
    if (response.status === 404) {
      UI.error(`The server at ${args.server} does not support heap dumps. Update and restart it first.`)
      process.exitCode = 1
      return
    }
    if (!response.ok) {
      UI.error(`Heap dump failed: HTTP ${response.status} from ${args.server}`)
      process.exitCode = 1
      return
    }
    const snapshot = (await response.json()) as { path?: unknown }
    if (typeof snapshot.path !== "string") {
      UI.error(`Unexpected response from ${args.server}: missing snapshot path`)
      process.exitCode = 1
      return
    }
    process.stdout.write(snapshot.path + EOL)
  },
})
