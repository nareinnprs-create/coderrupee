import { Effect } from "effect"
import path from "node:path"
import { effectCmd, CliError } from "../effect-cmd"
import { InstanceRef } from "@/effect/instance-ref"
import { Git } from "@/git"

/** Restores a rescue ref into a detached worktree, so the current tree is never overwritten. */
export const RestoreCommand = effectCmd({
  command: "restore",
  describe: "restore a rescue ref (cr/<user>/<session>) into a new worktree",
  builder: (yargs) =>
    yargs
      .option("from", {
        type: "string",
        demandOption: true,
        describe: "rescue ref, such as cr/ada@team/ses_123",
      })
      .option("path", { type: "string", describe: "where to put the restored worktree" }),
  handler: Effect.fn("Cli.restore")(function* (args) {
    const ctx = yield* InstanceRef
    if (!ctx) return yield* new CliError({ message: "restore must run inside a project" })

    const git = yield* Git.Service
    const remote = (yield* git.run(["remote"], { cwd: ctx.directory })).text().split(/\r?\n/).filter(Boolean)[0]
    if (!remote) return yield* new CliError({ message: "No git remote is configured; there is no shared copy to restore." })

    const ref = args.from.startsWith("refs/") ? args.from : `refs/${args.from}`
    const fetched = yield* git.run(["fetch", remote, `+${ref}:${ref}`], { cwd: ctx.directory })
    if (fetched.exitCode !== 0)
      return yield* new CliError({ message: `Could not fetch ${ref}: ${fetched.stderr.toString("utf8").trim()}` })

    const session = path.basename(ref)
    const target = args.path ?? path.join(path.dirname(ctx.worktree), `${path.basename(ctx.worktree)}-restore-${session}`)
    const added = yield* git.run(["worktree", "add", "--detach", target, ref], { cwd: ctx.directory })
    if (added.exitCode !== 0)
      return yield* new CliError({ message: `Could not create ${target}: ${added.stderr.toString("utf8").trim()}` })

    console.log(`Restored ${ref} to ${target}`)
  }),
})
