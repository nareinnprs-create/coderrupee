export * as MergeCoach from "./merge-coach"

import { Global } from "@coderrupee/core/global"
import { Effect } from "effect"
import path from "node:path"
import type { Git } from "./index"
import { runGate, type GateFailure } from "@/session/verify"

/**
 * A merge is rehearsed in a scratch worktree: merge, run the project gate, then show the result.
 * The real branch is never touched here; `--apply` is the explicit human approval step.
 */

export type Outcome =
  | { status: "ready"; worktree: string; commit: string }
  | { status: "conflict"; worktree: string; files: string[] }
  | { status: "gate-failed"; worktree: string; failures: GateFailure[] }

export const run = Effect.fn("MergeCoach.run")(function* (input: {
  git: Git.Interface
  cwd: string
  base: string
  head?: string
  commands: readonly string[]
  timeoutMs: number
}) {
  const worktree = path.join(Global.Path.tmp, `cr-merge-${crypto.randomUUID()}`)
  const added = yield* input.git.run(["worktree", "add", "--detach", worktree, input.head ?? "HEAD"], {
    cwd: input.cwd,
  })
  if (added.exitCode !== 0)
    return {
      status: "conflict" as const,
      worktree,
      files: [added.stderr.toString("utf8").trim() || "could not create the scratch worktree"],
    }

  const merged = yield* input.git.run(["merge", "--no-commit", "--no-ff", input.base], { cwd: worktree })
  if (merged.exitCode !== 0) {
    const files = (yield* input.git.run(["diff", "--name-only", "--diff-filter=U"], { cwd: worktree }))
      .text()
      .split(/\r?\n/)
      .filter(Boolean)
    return { status: "conflict" as const, worktree, files }
  }

  const failures = yield* Effect.promise(() =>
    runGate({ commands: input.commands, cwd: worktree, timeoutMs: input.timeoutMs }),
  )
  if (failures.length > 0) return { status: "gate-failed" as const, worktree, failures }

  const committed = yield* input.git.run(["commit", "-m", `merge ${input.base}`], { cwd: worktree })
  if (committed.exitCode !== 0)
    return {
      status: "gate-failed" as const,
      worktree,
      failures: [{ command: "git commit", code: committed.exitCode, seconds: 0, output: committed.stderr.toString("utf8").trim() }],
    }

  const commit = (yield* input.git.run(["rev-parse", "HEAD"], { cwd: worktree })).text().trim()
  return { status: "ready" as const, worktree, commit }
})

export const discard = Effect.fn("MergeCoach.discard")(function* (input: { git: Git.Interface; cwd: string; worktree: string }) {
  yield* input.git.run(["worktree", "remove", "--force", input.worktree], { cwd: input.cwd })
})
