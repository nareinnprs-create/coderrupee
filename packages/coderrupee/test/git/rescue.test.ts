import { $ } from "bun"
import { NodeServices } from "@effect/platform-node"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { describe, expect } from "bun:test"
import { Effect, Layer } from "effect"
import path from "node:path"
import { Git } from "../../src/git"
import { Rescue } from "../../src/git/rescue"
import { tmpdir } from "../fixture/fixture"
import { testEffect } from "../lib/effect"

const it = testEffect(LayerNode.compile(LayerNode.group([Git.node])).pipe(Layer.provideMerge(NodeServices.layer)))

const scopedTmpdir = (options?: Parameters<typeof tmpdir>[0]) =>
  Effect.acquireRelease(
    Effect.promise(() => tmpdir(options)),
    (tmp) => Effect.promise(() => tmp[Symbol.asyncDispose]()),
  )

describe("rescue refs", () => {
  it.live("pushes the whole worktree to refs/cr/<user>/<session> without touching the index", () =>
    Effect.gen(function* () {
      const repo = yield* scopedTmpdir({ git: true })
      const remote = yield* scopedTmpdir()
      yield* Effect.promise(() => $`git init --bare ${remote.path}`.quiet())
      yield* Effect.promise(() => $`git remote add origin ${remote.path}`.cwd(repo.path).quiet())
      yield* Effect.promise(() => Bun.write(path.join(repo.path, "work.txt"), "hello rescue"))

      const git = yield* Git.Service
      expect(yield* git.branch(repo.path)).toBeDefined()

      const result = yield* Rescue.push({ git, cwd: repo.path, owner: "ada@team", sessionID: "ses_test" })

      expect(result.pushed).toBe(true)
      expect(result.ref).toBe("refs/cr/ada-team/ses_test")

      const restored = yield* Effect.promise(() =>
        $`git --git-dir=${remote.path} show refs/cr/ada-team/ses_test:work.txt`.text(),
      )
      expect(restored.trim()).toBe("hello rescue")

      const staged = yield* Effect.promise(() => $`git diff --cached --name-only`.cwd(repo.path).text())
      expect(staged.trim()).toBe("")
    }),
  )

  it.live("skips silently when no remote is configured", () =>
    Effect.gen(function* () {
      const repo = yield* scopedTmpdir({ git: true })
      const git = yield* Git.Service
      const result = yield* Rescue.push({ git, cwd: repo.path, owner: "ada", sessionID: "ses_none" })

      expect(result.pushed).toBe(false)
      expect(result.warning).toBeUndefined()
    }),
  )
})
