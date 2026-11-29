import { Effect } from "effect"
import { effectCmd, CliError } from "../effect-cmd"
import { InstanceRef } from "@/effect/instance-ref"
import { Config } from "@/config/config"
import { Git } from "@/git"
import { MergeCoach } from "@/git/merge-coach"
import { SessionVerify } from "@/session/verify"

/**
 * Rehearses a merge in a scratch worktree and runs the project gate. Nothing reaches the real branch unless the
 * human passes `--apply` after reading the result; there is no silent auto-merge.
 */
export const MergeCoachCommand = effectCmd({
  command: "merge-coach <base>",
  describe: "rehearse merging <base>, run the project gate, and present the result for approval",
  builder: (yargs) =>
    yargs
      .positional("base", { type: "string", demandOption: true, describe: "branch to merge into your work" })
      .option("head", { type: "string", describe: "ref to merge into (default: HEAD)" })
      .option("apply", { type: "boolean", describe: "fast-forward your branch to the rehearsed merge after a clean gate" })
      .option("discard", { type: "boolean", describe: "remove the scratch worktree and do nothing" }),
  handler: Effect.fn("Cli.mergeCoach")(function* (args) {
    const ctx = yield* InstanceRef
    if (!ctx) return yield* new CliError({ message: "merge-coach must run inside a project" })

    const git = yield* Git.Service
    const config = yield* Config.Service
    const resolved = SessionVerify.resolve((yield* config.get()).verification)
    const commands = resolved?.commands ?? []

    const outcome = yield* MergeCoach.run({
      git,
      cwd: ctx.worktree,
      base: args.base,
      head: args.head,
      commands,
      timeoutMs: resolved?.timeoutMs ?? 10 * 60 * 1000,
    })

    if (args.discard) {
      yield* MergeCoach.discard({ git, cwd: ctx.worktree, worktree: outcome.worktree })
      console.log(`Discarded ${outcome.worktree}.`)
      return
    }

    if (outcome.status === "conflict") {
      console.error(`Merge conflict in ${outcome.worktree}:`)
      for (const file of outcome.files) console.error(`  ${file}`)
      console.error("Resolve it in that worktree, run the gate, then commit there. Your branch is unchanged.")
      process.exitCode = 1
      return
    }

    if (outcome.status === "gate-failed") {
      console.error(`The merge applied cleanly in ${outcome.worktree}, but the gate failed:`)
      for (const failure of outcome.failures)
        console.error(`\n$ ${failure.command}\nexit ${failure.code}\n${failure.output}`)
      console.error("Your branch is unchanged.")
      process.exitCode = 1
      return
    }

    console.log(`Merge rehearsed in ${outcome.worktree} (${outcome.commit}); the gate passed.`)
    console.log("Review it, then re-run with --apply to fast-forward your branch. Nothing was merged.")

    if (!args.apply) return
    const applied = yield* git.run(["merge", "--ff-only", outcome.commit], { cwd: ctx.worktree })
    if (applied.exitCode !== 0)
      return yield* new CliError({ message: `Could not apply: ${applied.stderr.toString("utf8").trim()}` })
    console.log(`Applied ${outcome.commit} to your branch.`)
  }),
})
