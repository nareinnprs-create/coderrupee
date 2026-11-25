export * as TeamIsolation from "./isolation"

import { FSUtil } from "@coderrupee/core/fs-util"
import { Global } from "@coderrupee/core/global"
import { Effect } from "effect"
import path from "node:path"
import { Git } from "@/git"
import { Project } from "@/project/project"
import { GitPresence } from "./git-presence"

/**
 * F6 git-mode isolation: give the opener their own linked worktree when another
 * owner is fresh in the shared `.git`. Bootstrap pre-warms it, and session
 * creation reuses the same path so the new session starts there.
 *
 * Returns the worktree directory, or undefined when the caller should stay in
 * the main worktree (not git, not the main tree, no foreign owner, or git failed).
 */
export const ensureWorktree = Effect.fn("TeamIsolation.ensureWorktree")(function* (input: {
  directory: string
  worktree: string
  project: Project.Info
  owner?: string
}) {
  if (input.project.vcs !== "git") return
  if (input.directory !== input.worktree) return

  const git = yield* Git.Service
  const fs = yield* FSUtil.Service
  const project = yield* Project.Service

  const owner =
    input.owner ??
    GitPresence.ownerFrom(
      process.env,
      (yield* git.run(["config", "user.email"], { cwd: input.worktree })).text().trim(),
    )
  const others = yield* GitPresence.others({ git, cwd: input.worktree, owner }).pipe(
    Effect.catchCause(() => Effect.succeed([])),
  )
  if (!GitPresence.shouldIsolate({ others, directory: input.directory, worktree: input.worktree })) return

  const name = GitPresence.worktreeName(owner)
  const directory = path.join(Global.Path.data, "worktree", input.project.id, name)
  if (yield* fs.exists(directory)) return directory

  yield* fs.makeDirectory(path.dirname(directory), { recursive: true })
  const created = yield* git.run(["worktree", "add", "-b", name, directory, "HEAD"], { cwd: input.worktree })
  if (created.exitCode !== 0) {
    yield* Effect.logWarning("team worktree failed", { warning: created.stderr.toString("utf8").trim() })
    return
  }
  yield* project.addSandbox(input.project.id, directory).pipe(Effect.ignore)
  return directory
})
