import { afterEach, describe, expect } from "bun:test"
import path from "path"
import { eq } from "drizzle-orm"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { FSUtil } from "@coderrupee/core/fs-util"
import { Database } from "@coderrupee/core/database/database"
import { WorktreeTable } from "@coderrupee/core/worktree/sql"
import { Effect } from "effect"
import { Git } from "../../src/git"
import { InstanceBootstrap } from "../../src/project/bootstrap"
import { InstanceStore } from "../../src/project/instance-store"
import { Worktree } from "../../src/worktree"
import { disposeAllInstances, requireInstance, TestInstance } from "../fixture/fixture"
import { testEffect } from "../lib/effect"

const it = testEffect(
  LayerNode.compile(LayerNode.group([Worktree.node, FSUtil.node, Git.node, Database.node]), [
    [InstanceStore.bootstrapNode, InstanceBootstrap.node],
  ]),
)

function normalize(input: string) {
  return input.replace(/\\/g, "/").toLowerCase()
}

const git = Effect.fn("WorktreeInventoryTest.git")(function* (cwd: string, args: string[]) {
  const service = yield* Git.Service
  const result = yield* service.run(args, { cwd })
  if (result.exitCode !== 0) throw new Error(`git ${args.join(" ")} failed: ${result.stderr.toString("utf8")}`)
  return result.text()
})

describe("Worktree project inventory", () => {
  afterEach(() => disposeAllInstances())

  it.instance(
    "persists project inventory, creates, and reconciles on refresh",
    () =>
      Effect.gen(function* () {
        const test = yield* TestInstance
        const fs = yield* FSUtil.Service
        const svc = yield* Worktree.Service
        const ctx = yield* requireInstance
        const root = test.directory
        const projectID = ctx.project.id
        const parent = path.join(path.dirname(root), `${path.basename(root)}-inventory-${Date.now()}`)
        const external = path.join(path.dirname(root), `${path.basename(root)}-external-${Date.now()}`)
        yield* Effect.addFinalizer(() =>
          Effect.promise(async () => {
            await Bun.spawn(["git", "worktree", "prune"], { cwd: root }).exited.catch(() => undefined)
            const fsp = await import("node:fs/promises")
            await fsp.rm(parent, { recursive: true, force: true })
            await fsp.rm(external, { recursive: true, force: true })
          }),
        )

        const initial = yield* svc.list({ projectID })
        expect(initial.map((item) => normalize(item.directory))).toContain(normalize(root))

        const created = yield* svc.create({ projectID, directory: parent, name: "inventory" })
        expect(normalize(created.directory)).toBe(normalize(path.join(parent, "inventory")))
        expect(yield* fs.isDir(created.directory)).toBe(true)

        const afterCreate = yield* svc.list({ projectID })
        expect(afterCreate).toContainEqual({ directory: created.directory, strategy: "git" })

        yield* git(root, ["worktree", "add", "--detach", external, "HEAD"])
        const beforeRefresh = yield* svc.list({ projectID })
        expect(beforeRefresh.map((item) => normalize(item.directory))).not.toContain(normalize(external))

        yield* svc.refresh({ projectID })
        const afterRefresh = yield* svc.list({ projectID })
        expect(
          afterRefresh.map((item) => ({ directory: normalize(item.directory), strategy: item.strategy })),
        ).toContainEqual({ directory: normalize(external), strategy: "git" })

        yield* fs.remove(external, { recursive: true }).pipe(Effect.orDie)
        yield* svc.refresh({ projectID })
        const afterPrune = yield* svc.list({ projectID })
        expect(afterPrune.map((item) => normalize(item.directory))).not.toContain(normalize(external))

        const removed = yield* svc.remove({ projectID, directory: created.directory, force: true })
        expect(removed).toBe(true)
        expect(yield* fs.exists(created.directory).pipe(Effect.orDie)).toBe(false)
        const afterRemove = yield* svc.list({ projectID })
        expect(afterRemove).not.toContainEqual({ directory: created.directory, strategy: "git" })
      }),
    { git: true },
    30_000,
  )

  it.instance(
    "seeds inventory on refresh and requires force to remove a dirty worktree",
    () =>
      Effect.gen(function* () {
        const test = yield* TestInstance
        const fs = yield* FSUtil.Service
        const database = yield* Database.Service
        const svc = yield* Worktree.Service
        const ctx = yield* requireInstance
        const root = test.directory
        const projectID = ctx.project.id
        const parent = path.join(path.dirname(root), `${path.basename(root)}-dirty-${Date.now()}`)
        yield* Effect.addFinalizer(() =>
          Effect.promise(async () => {
            const fsp = await import("node:fs/promises")
            await fsp.rm(parent, { recursive: true, force: true })
          }),
        )

        yield* database.db
          .delete(WorktreeTable)
          .where(eq(WorktreeTable.project_id, projectID))
          .run()
          .pipe(Effect.orDie)
        yield* svc.refresh({ projectID })
        const seeded = yield* svc.list({ projectID })
        expect(seeded.map((item) => normalize(item.directory))).toContain(normalize(root))

        const created = yield* svc.create({ projectID, directory: parent, name: "dirty" })
        yield* fs.writeFileString(path.join(created.directory, "dirty.txt"), "dirty").pipe(Effect.orDie)

        const error = yield* svc
          .remove({ projectID, directory: created.directory, force: false })
          .pipe(Effect.flip)
        expect(error).toBeInstanceOf(Worktree.RemoveFailedError)
        if (error instanceof Worktree.RemoveFailedError) expect(error.forceRequired).toBe(true)
        expect(yield* fs.exists(created.directory).pipe(Effect.orDie)).toBe(true)
        expect(yield* svc.list({ projectID })).toContainEqual({
          directory: created.directory,
          strategy: "git",
        })

        const removed = yield* svc.remove({ projectID, directory: created.directory, force: true })
        expect(removed).toBe(true)
        expect(yield* fs.exists(created.directory).pipe(Effect.orDie)).toBe(false)
      }),
    { git: true },
    30_000,
  )
})
