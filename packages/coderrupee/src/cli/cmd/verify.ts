import { Effect } from "effect"
import { effectCmd } from "../effect-cmd"
import { InstanceRef } from "@/effect/instance-ref"
import { Config } from "@/config/config"
import { runGate, SessionVerify } from "@/session/verify"

/** Runs the configured verification commands and exits non-zero when one fails. */
export const VerifyCommand = effectCmd({
  command: "verify",
  describe: "run this project's verification gate (config: verification.commands)",
  builder: (yargs) =>
    yargs
      .option("timeout", { describe: "milliseconds per command", type: "number" })
      .option("keep-going", { describe: "run every command even after one fails", type: "boolean" }),
  handler: Effect.fn("Cli.verify")(function* (args) {
    const ctx = yield* InstanceRef
    if (!ctx) return

    const config = yield* Config.Service
    const resolved = SessionVerify.resolve((yield* config.get()).verification)

    if (!resolved) {
      console.log("No verification gate configured. Add verification.commands to coderrupee.json.")
      return
    }

    const failures = yield* Effect.promise(() =>
      runGate({
        commands: resolved.commands,
        cwd: ctx.directory,
        timeoutMs: args.timeout ?? resolved.timeoutMs,
        keepGoing: args.keepGoing ?? false,
      }),
    )

    for (const failure of failures) {
      console.error(`\n$ ${failure.command}\nexit ${failure.code} in ${failure.seconds.toFixed(1)}s\n${failure.output}`)
    }

    if (failures.length === 0) {
      console.log(`Verification passed (${resolved.commands.length} command(s)).`)
      return
    }

    if (resolved.action === "warn") {
      console.error(`Verification failed: ${failures.length} command(s). Configured as warn-only, so this passes.`)
      return
    }

    console.error(`Verification failed: ${failures.length} command(s).`)
    process.exitCode = 1
  }),
})
