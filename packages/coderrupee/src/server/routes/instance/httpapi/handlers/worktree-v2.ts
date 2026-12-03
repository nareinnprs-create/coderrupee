import { AbsolutePath } from "@coderrupee/core/schema"
import { InstanceStore } from "@/project/instance-store"
import { Project } from "@/project/project"
import { Worktree } from "@/worktree"
import { errorMessage } from "@/util/error"
import { ProjectNotFoundError } from "@coderrupee/protocol/errors"
import { WorktreeError } from "@coderrupee/protocol/groups/worktree"
import { Effect } from "effect"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import { ServerApi as Api } from "../api"

// The v2 worktree routes wrap this package's Worktree service, which is instance-scoped, so the
// project's directory is resolved first and the service runs inside that instance.
export const worktreeV2Handlers = HttpApiBuilder.group(Api, "server.worktree", (handlers) => {
  const at = <A, E>(projectID: string, effect: Effect.Effect<A, E, Worktree.Service>) =>
    Effect.gen(function* () {
      const projects = yield* Project.Service
      const instances = yield* InstanceStore.Service
      const project = yield* projects.get(projectID as Parameters<typeof projects.get>[0])
      if (!project) return yield* new ProjectNotFoundError({ projectID, message: `Project not found: ${projectID}` })
      return yield* instances.provide({ directory: project.worktree }, Effect.flatMap(Worktree.Service, () => effect))
    })

  const badRequest = <A, R>(effect: Effect.Effect<A, Worktree.Error, R>) =>
    effect.pipe(
      Effect.mapError(
        (error) => new WorktreeError({ name: "WorktreeError", data: { message: errorMessage(error) } }),
      ),
    )

  return handlers
    .handle("worktree.list", (ctx) =>
      at(
        ctx.query.projectID,
        badRequest(
          Effect.flatMap(Worktree.Service, (tree) =>
            Effect.map(tree.list(), (items) => items.map((item) => ({ directory: AbsolutePath.make(item.directory) }))),
          ),
        ),
      ),
    )
    .handle("worktree.create", (ctx) =>
      at(
        ctx.payload.projectID,
        badRequest(
          Effect.flatMap(Worktree.Service, (tree) =>
            Effect.map(tree.create(ctx.payload), (info) => ({ directory: AbsolutePath.make(info.directory) })),
          ),
        ),
      ),
    )
    .handle("worktree.remove", (ctx) =>
      at(
        ctx.payload.projectID,
        badRequest(Effect.flatMap(Worktree.Service, (tree) => tree.remove(ctx.payload))).pipe(
          Effect.as(HttpApiSchema.NoContent.make()),
        ),
      ),
    )
    .handle("worktree.refresh", (ctx) =>
      // The fork's service reads git on every list and keeps no inventory to reconcile, so a
      // refresh is a list that surfaces git errors instead of silently caching.
      at(ctx.payload.projectID, badRequest(Effect.flatMap(Worktree.Service, (tree) => tree.list()))).pipe(
        Effect.as(HttpApiSchema.NoContent.make()),
      ),
    )
})
