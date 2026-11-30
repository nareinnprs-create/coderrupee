import { $ } from "bun"
import { NodeServices } from "@effect/platform-node"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { describe, expect } from "bun:test"
import { Effect, Layer } from "effect"
import path from "node:path"
import { Git } from "../../src/git"
import { MergeCoach } from "../../src/git/merge-coach"
import { tmpdir } from "../fixture/fixture"
import { testEffect } from "../lib/effect"

const it = testEffect(LayerNode.compile(LayerNode.group([Git.node])).pipe(Layer.provideMerge(NodeServices.layer)))

const scopedTmpdir = (options?: Parameters<typeof tmpdir>[0]) =>
  Effect.acquireRelease(
    Effect.promise(() => tmpdir(options)),
    (tmp) => Effect.promise(() => tmp[Symbol.asyncDispose]()),
  )

const head = (cwd: string) => Effect.promise(() => $`git rev-parse HEAD`.cwd(cwd).text())

describe("merge coach", () => {
  it.live("rehearses a clean merge and leaves the real branch alone", () =>
    Effect.gen(function* () {
      const repo = yield* scopedTmpdir({ git: true })
      const branch = (yield* Effect.promise(() => $`git branch --show-current`.cwd(repo.path).text())).trim()
      yield* Effect.promise(() => $`git checkout -b feature`.cwd(repo.path).quiet())
      yield* Effect.promise(() => Bun.write(path.join(repo.path, "feature.txt"), "feature"))
      yield* Effect.promise(() => $`git add -A && git commit -m feature`.cwd(repo.path).quiet())
      yield* Effect.promise(() => $`git checkout -f ${branch}`.cwd(repo.path).quiet())
      yield* Effect.promise(() => Bun.write(path.join(repo.path, "main.txt"), "main"))
      yield* Effect.promise(() => $`git add -A && git commit -m main`.cwd(repo.path).quiet())
      const before = yield* head(repo.path)

      const git = yield* Git.Service
      const outcome = yield* MergeCoach.run({
        git,
        cwd: repo.path,
        base: "feature",
        commands: ["git --version"],
        timeoutMs: 30_000,
      })

      expect(outcome.status).toBe("ready")
      expect(yield* head(repo.path)).toBe(before)
    }),
  )

  it.live("reports a conflict instead of merging", () =>
    Effect.gen(function* () {
      const repo = yield* scopedTmpdir({ git: true })
      const branch = (yield* Effect.promise(() => $`git branch --show-current`.cwd(repo.path).text())).trim()
      yield* Effect.promise(() => Bun.write(path.join(repo.path, "same.txt"), "base"))
      yield* Effect.promise(() => $`git add -A && git commit -m base`.cwd(repo.path).quiet())
      yield* Effect.promise(() => $`git checkout -b feature`.cwd(repo.path).quiet())
      yield* Effect.promise(() => Bun.write(path.join(repo.path, "same.txt"), "feature"))
      yield* Effect.promise(() => $`git commit -am feature`.cwd(repo.path).quiet())
      yield* Effect.promise(() => $`git checkout -f ${branch}`.cwd(repo.path).quiet())
      yield* Effect.promise(() => Bun.write(path.join(repo.path, "same.txt"), "main"))
      yield* Effect.promise(() => $`git commit -am main`.cwd(repo.path).quiet())

      const git = yield* Git.Service
      const outcome = yield* MergeCoach.run({
        git,
        cwd: repo.path,
        base: "feature",
        commands: ["git --version"],
        timeoutMs: 30_000,
      })

      expect(outcome.status).toBe("conflict")
      if (outcome.status === "conflict") expect(outcome.files).toContain("same.txt")
    }),
  )

  it.live("stops at the verification gate", () =>
    Effect.gen(function* () {
      const repo = yield* scopedTmpdir({ git: true })
      const branch = (yield* Effect.promise(() => $`git branch --show-current`.cwd(repo.path).text())).trim()
      yield* Effect.promise(() => $`git checkout -b feature`.cwd(repo.path).quiet())
      yield* Effect.promise(() => Bun.write(path.join(repo.path, "feature.txt"), "feature"))
      yield* Effect.promise(() => $`git add -A && git commit -m feature`.cwd(repo.path).quiet())
      // -f: the intent is "leave the feature branch", not "leave it only if the
      // working tree is clean. Windows runners intermittently report feature.txt
      // as modified here and abort the switch.
      yield* Effect.promise(() => $`git checkout -f ${branch}`.cwd(repo.path).quiet())
      const before = yield* head(repo.path)

      const git = yield* Git.Service
      const outcome = yield* MergeCoach.run({
        git,
        cwd: repo.path,
        base: "feature",
        commands: ["git definitely-not-a-command"],
        timeoutMs: 30_000,
      })

      expect(outcome.status).toBe("gate-failed")
      expect(yield* head(repo.path)).toBe(before)
    }),
  )
})
