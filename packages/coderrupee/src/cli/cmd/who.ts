import { cmd } from "./cmd"
import { UI } from "@/cli/ui"
import { ServerAuth } from "@/server/auth"
import { ATTACH_TOKEN_HEADER } from "@/server/shared/attach"

type Member = { owner: string; directory?: string; sessionID?: string; lastSeen: number }

/** `coderrupee who <url>` lists the users the server has seen in the last 90 seconds. */
export const WhoCommand = cmd({
  command: "who <url>",
  describe: "list users online on a team server",
  builder: (yargs) =>
    yargs
      .positional("url", { type: "string", describe: "http://team-host:4096", demandOption: true })
      .option("token", { type: "string", describe: "per-user attach token (team servers)" })
      .option("password", { alias: ["p"], type: "string", describe: "basic auth password" })
      .option("username", { alias: ["u"], type: "string", describe: "basic auth username" }),
  handler: async (args) => {
    const headers = {
      ...ServerAuth.headers({ password: args.password, username: args.username }),
      ...((args.token ?? process.env.CODERRUPEE_ATTACH_TOKEN)
        ? { [ATTACH_TOKEN_HEADER]: args.token ?? process.env.CODERRUPEE_ATTACH_TOKEN }
        : {}),
    }

    const response = await fetch(new URL("/team/presence", args.url), { headers })
    if (!response.ok) {
      UI.error(`who: ${response.status} ${response.statusText}`)
      process.exitCode = 1
      return
    }

    const body = (await response.json()) as { users?: Member[] }
    const users = body.users ?? []
    if (users.length === 0) {
      console.log("No one is online.")
      return
    }

    for (const user of users) {
      const seen = new Date(user.lastSeen).toISOString().slice(11, 19)
      console.log(`${user.owner.padEnd(24)} ${(user.directory ?? "-").padEnd(40)} ${seen}`)
    }
  },
})
