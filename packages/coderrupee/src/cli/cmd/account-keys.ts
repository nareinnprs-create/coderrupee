import { Effect } from "effect"
import { effectCmd } from "../effect-cmd"
import { call, owner } from "./control-api"

/**
 * Keys come from the CoderRupee control API on `coderrupee.opraiz.com`. The service token is the gate; `owner` is the
 * self-declared label the API records, so staff numbers are attribution rather than access control.
 */

export const AccountKeysCommand = effectCmd({
  command: "account-keys <action>",
  describe: "mint, list or revoke team API keys (action: key | attach | list | revoke)",
  instance: false,
  builder: (yargs) =>
    yargs
      .positional("action", { choices: ["key", "attach", "list", "revoke"] as const, demandOption: true })
      .option("owner", { describe: "who the key belongs to (default: CODERRUPEE_OWNER)", type: "string" })
      .option("label", { describe: "a note, such as the machine name", type: "string" })
      .option("ttl", { describe: "attach token lifetime in hours (default 12, max 24)", type: "number" }),
  handler: Effect.fn("Cli.accountKeys")(function* (args) {
    if (args.action === "key") {
      const body = yield* Effect.promise(() =>
        call("/api/keys", { method: "POST", body: { owner: owner(args.owner), label: args.label } }),
      )

      console.log(`Key for ${body.owner}:`)
      console.log(body.key)
      console.log("Shown once. Store it in your keyring, not in a dotfile.")
      return
    }

    if (args.action === "attach") {
      const ttlMs = args.ttl === undefined ? undefined : Math.min(args.ttl, 24) * 60 * 60 * 1000
      const body = yield* Effect.promise(() =>
        call("/api/attach/token", {
          method: "POST",
          body: { owner: owner(args.owner), label: args.label, ttlMs },
        }),
      )

      console.log(`Attach token for ${body.owner} (expires ${new Date(body.expiresAt).toISOString()}):`)
      console.log(body.token)
      console.log("Shown once. Pass it as `coderrupee attach <url> --token <t>`; do not write it to disk.")
      return
    }

    if (args.action === "list") {
      const body = yield* Effect.promise(() => call("/api/keys"))

      for (const key of body.keys ?? []) {
        const state = key.revoked_at ? "revoked" : "active"
        console.log(`${state.padEnd(8)} ${key.owner}${key.label ? ` (${key.label})` : ""}`)
      }

      return
    }

    const body = yield* Effect.promise(() =>
      call("/api/keys/revoke", { method: "POST", body: { owner: owner(args.owner) } }),
    )

    console.log(`Revoked ${body.revoked} key(s).`)
  }),
})
