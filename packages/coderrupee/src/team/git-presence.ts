export * as GitPresence from "./git-presence"

import { Effect } from "effect"
import fs from "node:fs"
import path from "node:path"
import type { Git } from "@/git"

/**
 * Git-mode presence without a server: each staff machine drops a heartbeat in the shared `.git` directory.
 * When someone else is fresh, opening the main worktree gives the opener their own linked worktree (F6).
 */

const TTL_MS = 5 * 60 * 1000
const DIR = "coderrupee/presence"

export type Member = { owner: string; lastSeen: number }

export function ownerFrom(env: Record<string, string | undefined>, email: string | undefined) {
  return env.CODERRUPEE_OWNER || email || env.USERNAME || env.USER || "local"
}

export function file(owner: string) {
  return `${owner.replace(/[^A-Za-z0-9._@-]+/g, "-")}.json`
}

/** Branch and directory name of an owner's linked worktree. */
export function worktreeName(owner: string) {
  return `cr-${owner.replace(/[^A-Za-z0-9]+/g, "-").toLowerCase()}`
}

/** One heartbeat per owner, read back with a short TTL so a crashed machine does not block anyone forever. */
export const beat = Effect.fn("GitPresence.beat")(function* (input: { git: Git.Interface; cwd: string; owner: string }) {
  const common = yield* commonDir(input.git, input.cwd)
  if (!common) return
  const dir = path.join(common, DIR)
  yield* Effect.sync(() => fs.mkdirSync(dir, { recursive: true }))
  yield* Effect.sync(() =>
    fs.writeFileSync(path.join(dir, file(input.owner)), JSON.stringify({ owner: input.owner, lastSeen: Date.now() })),
  )
})

export const others = Effect.fn("GitPresence.others")(function* (input: {
  git: Git.Interface
  cwd: string
  owner: string
}) {
  const common = yield* commonDir(input.git, input.cwd)
  if (!common) return []
  const dir = path.join(common, DIR)
  const now = Date.now()
  const members = yield* Effect.sync(() => {
    if (!fs.existsSync(dir)) return []
    return fs
      .readdirSync(dir)
      .filter((name) => name.endsWith(".json"))
      .flatMap((name) => {
        const raw = fs.readFileSync(path.join(dir, name), "utf8")
        const value = JSON.parse(raw) as Member
        return typeof value?.owner === "string" && typeof value.lastSeen === "number" ? [value] : []
      })
  }).pipe(Effect.catch(() => Effect.succeed([] as Member[])))
  return members.filter((member) => member.owner !== input.owner && now - member.lastSeen < TTL_MS)
})

/** Only the main worktree isolates; a worktree someone already opened is their slice. */
export function shouldIsolate(input: { others: Member[]; directory: string; worktree: string }) {
  return input.others.length > 0 && input.directory === input.worktree
}

const commonDir = Effect.fnUntraced(function* (git: Git.Interface, cwd: string) {
  const result = yield* git.run(["rev-parse", "--git-common-dir"], { cwd })
  if (result.exitCode !== 0) return
  const value = result.text().trim()
  return value ? path.resolve(cwd, value) : undefined
})
