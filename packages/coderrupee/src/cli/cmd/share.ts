import { Effect } from "effect"
import { effectCmd } from "../effect-cmd"
import { call, owner } from "./control-api"

/** Publishes read-only share links to the team inbox, and takes them back. */
export const ShareCommand = effectCmd({
  command: "share <action> [url]",
  describe: "publish, list or revoke team share links (action: publish | list | revoke)",
  instance: false,
  builder: (yargs) =>
    yargs
      .positional("action", { choices: ["publish", "list", "revoke"] as const, demandOption: true })
      .positional("url", { describe: "the read-only share URL (publish)", type: "string" })
      .option("title", { describe: "what the inbox shows", type: "string" })
      .option("project", { describe: "project the session belongs to", type: "string" })
      .option("owner", { describe: "who shared it (default: CODERRUPEE_OWNER)", type: "string" })
      .option("id", { describe: "the link id (revoke)", type: "string" }),
  handler: Effect.fn("Cli.share")(function* (args) {
    if (args.action === "publish") {
      if (!args.url) throw new Error("Pass the share URL: coderrupee share publish <url>")

      const body = yield* Effect.promise(() =>
        call("/api/share", {
          method: "POST",
          body: { url: args.url, title: args.title, project: args.project, owner: owner(args.owner) },
        }),
      )

      if (typeof body.id !== "string") throw new Error(`Control API did not return a share id: ${JSON.stringify(body)}`)
      console.log(`Published ${body.id}`)
      return
    }

    if (args.action === "list") {
      const body = yield* Effect.promise(() => call("/api/share"))

      for (const session of body.sessions ?? []) {
        console.log(`${session.id}  ${session.title}  ${session.url}`)
      }

      return
    }

    if (!args.id) throw new Error("Pass the link id: coderrupee share revoke --id <id>")

    const body = yield* Effect.promise(() => call("/api/share/revoke", { method: "POST", body: { id: args.id } }))
    if (typeof body.revoked !== "number") throw new Error(`Control API did not confirm the revoke: ${JSON.stringify(body)}`)
    console.log(`Revoked ${body.revoked} link(s).`)
  }),
})
