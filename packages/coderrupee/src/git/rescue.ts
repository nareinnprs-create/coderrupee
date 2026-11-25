export * as Rescue from "./rescue"

import { Global } from "@coderrupee/core/global"
import { Effect } from "effect"
import fs from "node:fs"
import path from "node:path"
import type { Git } from "./index"

/**
 * Rescue refs: a per-person, per-session commit of the whole worktree pushed to the shared remote.
 *
 * The commit is built through a temporary index, so the user's index, branch and working tree are never touched.
 * Every failure is reported, never thrown: a rescue push must not block a checkpoint.
 */

export type Result = { pushed: boolean; ref?: string; warning?: string }

/** `refs/cr/<user>/<session>`; the user part is sanitized so it is always a valid ref segment. */
export function ref(owner: string, sessionID: string) {
  const user = owner.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "unknown"
  return `refs/cr/${user}/${sessionID}`
}

export const push = Effect.fn("Rescue.push")(function* (input: {
  git: Git.Interface
  cwd: string
  owner: string
  sessionID: string
}) {
  const index = path.join(Global.Path.tmp, `cr-index-${crypto.randomUUID()}`)
  const env = { GIT_INDEX_FILE: index }

  return yield* Effect.gen(function* () {
    const head = yield* input.git.run(["rev-parse", "--verify", "HEAD"], { cwd: input.cwd })
    const hasHead = head.exitCode === 0

    const read = yield* input.git.run(hasHead ? ["read-tree", "HEAD"] : ["read-tree", "--empty"], {
      cwd: input.cwd,
      env,
    })
    if (read.exitCode !== 0) return { pushed: false, warning: read.stderr.toString("utf8").trim() }

    const add = yield* input.git.run(["add", "-A"], { cwd: input.cwd, env })
    if (add.exitCode !== 0) return { pushed: false, warning: add.stderr.toString("utf8").trim() }

    const tree = yield* input.git.run(["write-tree"], { cwd: input.cwd, env })
    if (tree.exitCode !== 0) return { pushed: false, warning: tree.stderr.toString("utf8").trim() }

    const remote = (yield* input.git.run(["remote"], { cwd: input.cwd })).text().split(/\r?\n/).filter(Boolean)[0]
    if (!remote) return { pushed: false }

    const target = ref(input.owner, input.sessionID)
    const message = `rescue ${input.owner} ${input.sessionID} ${new Date().toISOString()}`
    const commit = yield* input.git.run(
      [
        "commit-tree",
        tree.text().trim(),
        ...(hasHead ? ["-p", "HEAD"] : []),
        "-m",
        message,
      ],
      { cwd: input.cwd },
    )
    if (commit.exitCode !== 0) return { pushed: false, warning: commit.stderr.toString("utf8").trim() }

    const pushed = yield* input.git.run(["push", remote, `${commit.text().trim()}:${target}`], { cwd: input.cwd })
    if (pushed.exitCode !== 0) return { pushed: false, ref: target, warning: pushed.stderr.toString("utf8").trim() }

    return { pushed: true, ref: target }
  }).pipe(Effect.ensuring(Effect.sync(() => fs.rmSync(index, { force: true }))))
})
