import { AbsolutePath } from "@coderrupee/core/schema"
import { Project } from "@/project/project"
import { Worktree } from "@/worktree"
import { errorMessage } from "@/util/error"
import { ProjectNotFoundError } from "@coderrupee/protocol/errors"
import { WorktreeError } from "@coderrupee/protocol/groups/worktree"
import { Effect } from "effect"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import { ServerApi as Api } from "../api"

// Project-based inventory routes: each request resolves the project by ID and never boots a location.
export const worktreeV2Handlers = HttpApiBuilder.group(Api, "server.worktree", (handlers) =>
  Effect.gen(function* () {
    const projects = yield* Project.Service
    const worktrees = yield* Worktree.Service

    const requireProject = (projectID: string) =>
      Effect.gen(function* () {
        const project = yield* projects.get(projectID as Parameters<typeof projects.get>[0])
        if (!project) return yield* new ProjectNotFoundError({ projectID, message: `Project not found: ${projectID}` })
        return project
      })

    const badRequest = <A, R>(effect: Effect.Effect<A, Worktree.Error, R>) =>
      effect.pipe(
        Effect.mapError(
          (error) =>
            new WorktreeError({
              name: "WorktreeError",
              data: {
                message: errorMessage(error),
                ...(error instanceof Worktree.RemoveFailedError && error.forceRequired !== undefined
                  ? { forceRequired: error.forceRequired }
                  : {}),
              },
            }),
        ),
      )

    return handlers
      .handle("worktree.list", (ctx) =>
        Effect.gen(function* () {
          yield* requireProject(ctx.query.projectID)
          const items = yield* worktrees.list({ projectID: ctx.query.projectID }).pipe(badRequest)
          return items.map((item) => ({
            directory: AbsolutePath.make(item.directory),
            ...(item.strategy ? { strategy: item.strategy } : {}),
          }))
        }),
      )
      .handle("worktree.create", (ctx) =>
        Effect.gen(function* () {
          yield* requireProject(ctx.payload.projectID)
          const info = yield* worktrees.create(ctx.payload).pipe(badRequest)
          return { directory: AbsolutePath.make(info.directory) }
        }),
      )
      .handle("worktree.remove", (ctx) =>
        Effect.gen(function* () {
          yield* requireProject(ctx.payload.projectID)
          yield* worktrees.remove(ctx.payload).pipe(badRequest)
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle("worktree.refresh", (ctx) =>
        Effect.gen(function* () {
          yield* requireProject(ctx.payload.projectID)
          yield* worktrees.refresh({ projectID: ctx.payload.projectID }).pipe(badRequest)
          return HttpApiSchema.NoContent.make()
        }),
      )
  }),
)
