import { makeGlobalNode } from "@coderrupee/core/effect/app-node"
import { FileMutationAdapter } from "../tool/file-mutation-adapter"
import { Plugin } from "../plugin"
import { Format } from "../format"
import { LSP } from "@/lsp/lsp"
import { Snapshot } from "../snapshot"
import * as Project from "./project"
import * as Vcs from "./vcs"
import { InstanceState } from "@/effect/instance-state"
import { ShareNext } from "@/share/share-next"
import { FSUtil } from "@coderrupee/core/fs-util"
import { Effect, Layer } from "effect"
import { Config } from "@/config/config"
import { Service } from "./bootstrap-service"
import { Git } from "@/git"
import { GitPresence } from "@/team/git-presence"
import { TeamIsolation } from "@/team/isolation"

export { Service } from "./bootstrap-service"
export type { Interface } from "./bootstrap-service"

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    // Yield each bootstrap dep at layer init so `run` itself has R = never.
    // InstanceStore imports only the lightweight tag from bootstrap-service.ts,
    // so it can depend on bootstrap without importing this implementation graph.
    const config = yield* Config.Service
    const fs = yield* FSUtil.Service
    const format = yield* Format.Service
    const lsp = yield* LSP.Service
    yield* FileMutationAdapter.registerFileMutationAdapter(format, lsp)
    const plugin = yield* Plugin.Service
    const project = yield* Project.Service
    const shareNext = yield* ShareNext.Service
    const snapshot = yield* Snapshot.Service
    const vcs = yield* Vcs.Service
    const git = yield* Git.Service

    const run = Effect.gen(function* () {
      const ctx = yield* InstanceState.context
      yield* Effect.logInfo("bootstrapping", { directory: ctx.directory })
      // everything depends on config so eager load it for nice traces
      yield* config.get()
      // Plugin can mutate config so it has to be initialized before anything else.
      yield* plugin.init()
      // Each service self-manages its own slow work via Effect.forkScoped against
      // its per-instance state scope. We just await materialization here.
      yield* Effect.forEach(
        [lsp, shareNext, format, vcs, snapshot, project],
        (s) => s.init().pipe(Effect.catchCause((cause) => Effect.logWarning("init failed", { cause }))),
        { concurrency: "unbounded", discard: true },
      ).pipe(Effect.withSpan("InstanceBootstrap.init"))

      // Git-mode team isolation: heartbeat in the shared .git, then give the opener their own worktree
      // when someone else is already active in the main tree.
      const owner = GitPresence.ownerFrom(
        process.env,
        (yield* git.run(["config", "user.email"], { cwd: ctx.worktree })).text().trim(),
      )
      yield* GitPresence.beat({ git, cwd: ctx.worktree, owner }).pipe(
        Effect.catchCause((cause) => Effect.logWarning("team heartbeat failed", { cause })),
      )
      const isolated = yield* TeamIsolation.ensureWorktree({
        directory: ctx.directory,
        worktree: ctx.worktree,
        project: ctx.project,
        owner,
      }).pipe(
        Effect.provideService(Git.Service, git),
        Effect.provideService(FSUtil.Service, fs),
        Effect.provideService(Project.Service, project),
        Effect.catchCause((cause) => Effect.logWarning("team worktree failed", { cause }).pipe(Effect.as(undefined))),
      )
      if (isolated) yield* Effect.logInfo("team worktree ready", { directory: isolated })
    }).pipe(Effect.withSpan("InstanceBootstrap"))

    return Service.of({ run })
  }),
)

export const node = makeGlobalNode({
  service: Service,
  layer: layer,
  deps: [
    Config.node,
    Format.node,
    LSP.node,
    Plugin.node,
    Project.node,
    ShareNext.node,
    Snapshot.node,
    Vcs.node,
    Git.node,
    FSUtil.node,
  ],
})

export * as InstanceBootstrap from "./bootstrap"
