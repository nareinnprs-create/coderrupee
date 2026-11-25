import { NodeServices } from "@effect/platform-node"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { describe, expect, test } from "bun:test"
import { Effect, Layer } from "effect"
import { Git } from "../../src/git"
import { GitPresence } from "../../src/team/git-presence"
import { tmpdir } from "../fixture/fixture"
import { testEffect } from "../lib/effect"

const it = testEffect(LayerNode.compile(LayerNode.group([Git.node])).pipe(Layer.provideMerge(NodeServices.layer)))

const scopedTmpdir = (options?: Parameters<typeof tmpdir>[0]) =>
  Effect.acquireRelease(
    Effect.promise(() => tmpdir(options)),
    (tmp) => Effect.promise(() => tmp[Symbol.asyncDispose]()),
  )

describe("git-mode team presence", () => {
  it.live("sees another fresh owner and hides a stale one", () =>
    Effect.gen(function* () {
      const repo = yield* scopedTmpdir({ git: true })
      const git = yield* Git.Service
      yield* GitPresence.beat({ git, cwd: repo.path, owner: "ada@team" })

      const seen = yield* GitPresence.others({ git, cwd: repo.path, owner: "grace@team" })
      expect(seen.map((member) => member.owner)).toEqual(["ada@team"])

      const self = yield* GitPresence.others({ git, cwd: repo.path, owner: "ada@team" })
      expect(self).toEqual([])
    }),
  )

  test("isolates only the main worktree when someone else is active", () => {
    const others = [{ owner: "ada@team", lastSeen: Date.now() }]
    expect(GitPresence.shouldIsolate({ others, directory: "/repo", worktree: "/repo" })).toBe(true)
    expect(GitPresence.shouldIsolate({ others, directory: "/repo-ada", worktree: "/repo" })).toBe(false)
    expect(GitPresence.shouldIsolate({ others: [], directory: "/repo", worktree: "/repo" })).toBe(false)
  })

  test("falls back from env to git email to the OS user", () => {
    expect(GitPresence.ownerFrom({ CODERRUPEE_OWNER: "ada" }, "git@team")).toBe("ada")
    expect(GitPresence.ownerFrom({}, "git@team")).toBe("git@team")
    expect(GitPresence.ownerFrom({ USERNAME: "win" }, undefined)).toBe("win")
  })
})
