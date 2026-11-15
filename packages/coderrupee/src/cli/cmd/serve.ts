import { Effect } from "effect"
import { effectCmd, CliError } from "../effect-cmd"
import { withNetworkOptions, resolveNetworkOptions } from "../network"
import { Flag } from "@coderrupee/core/flag/flag"

export const ServeCommand = effectCmd({
  command: "serve",
  builder: (yargs) => withNetworkOptions(yargs).option("cpu-profile", {
    type: "string",
    describe: "write a CPU profile to this path when the process stops",
  }),
  describe: "starts a headless coderrupee server",
  // Server loads instances per-request via x-coderrupee-directory header - no
  // need for an ambient project InstanceContext at startup.
  instance: false,
  handler: Effect.fn("Cli.serve")(function* (args) {
    const { Server } = yield* Effect.promise(() => import("../../server/server"))
    if (!Flag.CODERRUPEE_SERVER_PASSWORD) {
      console.log("Warning: CODERRUPEE_SERVER_PASSWORD is not set; server is unsecured.")
    }
    const opts = yield* resolveNetworkOptions(args)
    const body = Effect.gen(function* () {
      const server = yield* Effect.promise(() => Server.listen(opts))
      console.log(`coderrupee server listening on http://${server.hostname}:${server.port}`)

      yield* Effect.never
    })
    const target = args["cpu-profile"]
    if (!target) return yield* body
    const { CpuProfile } = yield* Effect.promise(() => import("../cpu-profile"))
    return yield* CpuProfile.run(target, body).pipe(
      Effect.mapError((error) => new CliError({ message: error.message })),
    )
  }),
})
