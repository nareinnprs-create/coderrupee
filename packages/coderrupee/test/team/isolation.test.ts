import { afterEach, expect } from "bun:test"
import { existsSync } from "node:fs"
import path from "node:path"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { CrossSpawnSpawner } from "@coderrupee/core/cross-spawn-spawner"
import { Global } from "@coderrupee/core/global"
import { Effect, Layer } from "effect"
import { InstanceState } from "../../src/effect/instance-state"
import { Git } from "../../src/git"
import { InstanceBootstrap } from "../../src/project/bootstrap-service"
import { InstanceStore } from "../../src/project/instance-store"
import { Session } from "../../src/session/session"
import { GitPresence } from "../../src/team/git-presence"
import { disposeAllInstances, tmpdirScoped } from "../fixture/fixture"
import { testEffect } from "../lib/effect"

// F6 provisioning lives in Session.create, not in bootstrap, so the test swaps
// bootstrap for a no-op and still expects the worktree to appear.
const noopBootstrap = Layer.succeed(InstanceBootstrap.Service, InstanceBootstrap.Service.of({ run: Effect.void }))

const it = testEffect(
  LayerNode.compile(LayerNode.group([InstanceStore.node, Session.node, Git.node, CrossSpawnSpawner.node]), [
    [InstanceStore.bootstrapNode, noopBootstrap],
  ]),
)

afterEach(async () => {
  await disposeAllInstances()
})

const withOwner = (owner: string) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const previous = process.env.CODERRUPEE_OWNER
      process.env.CODERRUPEE_OWNER = owner
      return previous
    }),
    (previous) =>
      Effect.sync(() => {
        if (previous === undefined) delete process.env.CODERRUPEE_OWNER
        else process.env.CODERRUPEE_OWNER = previous
      }),
  )

it.live("lands a new session in the per-user worktree when a teammate is active", () =>
  Effect.gen(function* () {
    const dir = yield* tmpdirScoped({ git: true })
    const git = yield* Git.Service
    const store = yield* InstanceStore.Service
    const sessions = yield* Session.Service
    yield* withOwner("grace@team")
    yield* GitPresence.beat({ git, cwd: dir, owner: "ada@team" })

    const created = yield* store.provide(
      { directory: dir },
      Effect.gen(function* () {
        const ctx = yield* InstanceState.context
        return { ctx, info: yield* sessions.create({ title: "team" }) }
      }),
    )

    const worktree = path.join(Global.Path.data, "worktree", created.ctx.project.id, "cr-grace-team")
    expect(created.info.directory).toBe(worktree)
    expect(existsSync(worktree)).toBe(true)
  }),
)

it.live("keeps a new session in the main worktree when no teammate is active", () =>
  Effect.gen(function* () {
    const dir = yield* tmpdirScoped({ git: true })
    const store = yield* InstanceStore.Service
    const sessions = yield* Session.Service
    yield* withOwner("grace@team")

    const info = yield* store.provide({ directory: dir }, sessions.create({ title: "solo" }))
    expect(info.directory).toBe(dir)
  }),
)
