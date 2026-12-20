import path from "node:path"
import { Effect } from "effect"
import { Global } from "@coderrupee/core/global"
import { CliError, effectCmd, fail } from "../effect-cmd"
import { startControlPlane } from "@/server/control-plane"

/** Runs the self-hosted control plane locally: keys, attach tokens, spend, share inbox and flags. */
export const ControlPlaneCommand = effectCmd({
  command: "control-plane",
  describe: "run a local self-hosted control plane for keys, spend and share links",
  instance: false,
  builder: (yargs) =>
    yargs
      .option("port", { describe: "port to listen on (default: 7777)", type: "number" })
      .option("hostname", { describe: "hostname to bind (default: 127.0.0.1)", type: "string" })
      .option("db", { describe: "SQLite database path (default: <data>/control-plane.db)", type: "string" })
      .option("token", { describe: "service token (default: CODERRUPEE_SERVICE_TOKEN)", type: "string" }),
  handler: Effect.fn("Cli.controlPlane")(function* (args) {
    const token = args.token ?? process.env.CODERRUPEE_SERVICE_TOKEN
    if (!token) return yield* fail("CODERRUPEE_SERVICE_TOKEN is not set; set it or pass --token")

    const plane = yield* Effect.try({
      try: () =>
        startControlPlane({
          port: args.port ?? 7777,
          hostname: args.hostname ?? "127.0.0.1",
          dbPath: args.db ?? path.join(Global.Path.data, "control-plane.db"),
          serviceToken: token,
        }),
      catch: (error) =>
        new CliError({
          message: `Failed to start control plane: ${error instanceof Error ? error.message : String(error)}`,
        }),
    })

    console.log(`CoderRupee control plane on ${plane.url}`)
    console.log(`Spend dashboard: ${plane.url}/spend`)
    console.log(`Point clients here with CODERRUPEE_API_URL=${plane.url} and CODERRUPEE_SERVICE_TOKEN=<same token>`)
    console.log("Press Ctrl+C to stop.")

    yield* Effect.promise(() => new Promise<void>(() => {}))
    return plane
  }),
})
