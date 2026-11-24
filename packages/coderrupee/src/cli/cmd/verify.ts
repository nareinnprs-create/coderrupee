import { Effect } from "effect"
import { effectCmd } from "../effect-cmd"
import { InstanceRef } from "@/effect/instance-ref"
import { Config } from "@/config/config"
import { SessionVerify } from "@/session/verify"

/** Runs the configured verification commands in order and exits non-zero when one fails. */
export const VerifyCommand = effectCmd({
  command: "verify",
  describe: "run this project's verification gate (config: verification.commands)",
  builder: (yargs) =>
    yargs.option("timeout", { describe: "milliseconds per command", type: "number" }).option("keep-going", {
      describe: "run every command even after one fails",
      type: "boolean",
    }),
  handler: Effect.fn("Cli.verify")(function* (args) {
    const ctx = yield* InstanceRef
    if (!ctx) return

    const config = yield* Config.Service
    const resolved = SessionVerify.resolve((yield* config.get()).verification)

    if (!resolved) {
      console.log("No verification gate configured. Add verification.commands to coderrupee.json.")
      return
    }

    const timeout = args.timeout ?? resolved.timeoutMs
    const failures: string[] = []

    for (const command of resolved.commands) {
      console.log(`\n$ ${command}`)

      const started = Date.now()
      const child = Bun.spawn({
        cmd: Bun.env.ComSpec ? [Bun.env.ComSpec, "/d", "/s", "/c", command] : ["/bin/sh", "-c", command],
        cwd: ctx.directory,
        stdout: "inherit",
        stderr: "inherit",
        env: Bun.env,
      })

      const timer = setTimeout(() => child.kill(), timeout)
      const code = yield* Effect.promise(() => child.exited)
      clearTimeout(timer)

      const seconds = ((Date.now() - started) / 1000).toFixed(1)

      if (code === 0) {
        console.log(`  passed in ${seconds}s`)
        continue
      }

      failures.push(command)
      console.log(`  failed with exit ${code} in ${seconds}s`)

      if (!args.keepGoing) break
    }

    if (failures.length === 0) {
      console.log("\nVerification passed.")
      return
    }

    console.error(`\nVerification failed: ${failures.length} command(s).`)
    if (resolved.action === "warn") {
      console.error("Configured as warn-only, so this does not fail the run.")
      return
    }

    process.exitCode = 1
  }),
})
