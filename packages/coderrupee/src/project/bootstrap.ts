import { makeGlobalNode } from "@coderrupee/core/effect/app-node"
import { AbsolutePath } from "@coderrupee/core/schema"
import { FSUtil } from "@coderrupee/core/fs-util"
import { ProjectDirectories } from "@coderrupee/core/project/directories"
import { FileMutationAdapter } from "../tool/file-mutation-adapter"
import { Plugin } from "../plugin"
import { Format } from "../format"
import { LSP } from "@/lsp/lsp"
import { Snapshot } from "../snapshot"
import * as Project from "./project"
import * as Vcs from "./vcs"
import { InstanceState } from "@/effect/instance-state"
import { ShareNext } from "@/share/share-next"
import { Effect, Layer } from "effect"
import path from "path"
import { Config } from "@/config/config"
import { Agent } from "@/agent/agent"
import { Service } from "./bootstrap-service"

export { Service } from "./bootstrap-service"
export type { Interface } from "./bootstrap-service"

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    // Yield each bootstrap dep at layer init so `run` itself has R = never.
    // InstanceStore imports only the lightweight tag from bootstrap-service.ts,
    // so it can depend on bootstrap without importing this implementation graph.
    const config = yield* Config.Service
    const agent = yield* Agent.Service
    const format = yield* Format.Service
    const lsp = yield* LSP.Service
    yield* FileMutationAdapter.registerFileMutationAdapter(format, lsp)
    const plugin = yield* Plugin.Service
    const project = yield* Project.Service
    const shareNext = yield* ShareNext.Service
    const snapshot = yield* Snapshot.Service
    const vcs = yield* Vcs.Service
    const projectDirectories = yield* ProjectDirectories.Service

    const run = Effect.gen(function* () {
      const ctx = yield* InstanceState.context
      yield* Effect.logInfo("bootstrapping", { directory: ctx.directory })
      // everything depends on config so eager load it for nice traces
      const cfg = yield* config.get()
      // Multi-repo workspaces: register the configured sibling repos as part of this
      // project so membership checks and project APIs treat them as one workspace.
      if ((cfg.workspaces?.length ?? 0) > 0) {
        const root = FSUtil.resolve(ctx.worktree)
        yield* Effect.forEach(cfg.workspaces ?? [], (workspace) =>
          projectDirectories
            .create({
              projectID: ctx.project.id,
              directory: AbsolutePath.make(
                path.isAbsolute(workspace) ? FSUtil.resolve(workspace) : path.join(root, workspace),
              ),
              behavior: "ignore",
            })
            .pipe(Effect.catchCause((cause) => Effect.logWarning("workspace registration failed", { workspace, cause }))),
        )
      }
      // Plugin can mutate config so it has to be initialized before anything else.
      yield* plugin.init()
      // Reading the runtime agents seeds the v2 agent service the desktop composer reads.
      yield* agent.list().pipe(Effect.catchCause((cause) => Effect.logWarning("agent seed failed", { cause })))
      // Each service self-manages its own slow work via Effect.forkScoped against
      // its per-instance state scope. We just await materialization here.
      yield* Effect.forEach(
        [lsp, shareNext, format, vcs, snapshot, project],
        (s) => s.init().pipe(Effect.catchCause((cause) => Effect.logWarning("init failed", { cause }))),
        { concurrency: "unbounded", discard: true },
      ).pipe(Effect.withSpan("InstanceBootstrap.init"))
    }).pipe(Effect.withSpan("InstanceBootstrap"))

    return Service.of({ run })
  }),
)

export const node = makeGlobalNode({
  service: Service,
  layer: layer,
  deps: [
    Config.node,
    Agent.node,
    Format.node,
    LSP.node,
    Plugin.node,
    Project.node,
    ShareNext.node,
    Snapshot.node,
    Vcs.node,
    ProjectDirectories.node,
  ],
})

export * as InstanceBootstrap from "./bootstrap"
