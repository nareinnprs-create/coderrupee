import { Config as EffectConfig, Context, Effect, Layer } from "effect"
import { HttpApiBuilder, OpenApi } from "effect/http-api"
import { HttpClient, HttpMiddleware, HttpRouter, HttpServer, HttpServerResponse } from "effect/http"
import * as Socket from "effect/socket/Socket"
import { FSUtil } from "@coderrupee/core/fs-util"
import * as Observability from "@coderrupee/core/observability"
import { Account } from "@/account/account"
import { Agent } from "@/agent/agent"
import { Auth } from "@/auth"
import { BackgroundJob } from "@/background/job"
import { Command } from "@/command"
import { Config } from "@/config/config"
import { Workspace } from "@/control-plane/workspace"
import { Env } from "@/env"
import { EventV2Bridge } from "@/event-v2-bridge"
import { Format } from "@/format"
import { Git } from "@/git"
import { Installation } from "@/installation"
import { LSP } from "@/lsp/lsp"
import { MCP } from "@/mcp"
import { McpAuth } from "@/mcp/auth"
import { Permission } from "@/permission"
import { Plugin } from "@/plugin"
import { PluginPtyEnvironment } from "@/plugin/pty-environment"
import { InstanceStore } from "@/project/instance-store"
import { Project } from "@/project/project"
import { Vcs } from "@/project/vcs"
import { ProviderAuth } from "@/provider/auth"
import { Provider } from "@/provider/provider"
import { Question } from "@/question"
import { SessionCompaction } from "@/session/compaction"
import { Instruction } from "@/session/instruction"
import { LLM } from "@/session/llm"
import { SessionProcessor } from "@/session/processor"
import { SessionPrompt } from "@/session/prompt"
import { SessionRevert } from "@/session/revert"
import { SessionRunState } from "@/session/run-state"
import { Session } from "@/session/session"
import { Schedule } from "@/session/schedule"
import { SessionTransfer } from "@coderrupee/core/session/transfer"
import { SessionStats } from "@coderrupee/core/session/stats"
import { SessionStatus } from "@/session/status"
import { SessionSummary } from "@/session/summary"
import { Todo } from "@/session/todo"
import { Goal } from "@/session/goal"
import { SessionShare } from "@/share/session"
import { ShareNext } from "@/share/share-next"
import { Skill } from "@/skill"
import { Discovery } from "@/skill/discovery"
import { Snapshot } from "@/snapshot"
import { Storage } from "@/storage/storage"
import { ToolRegistry } from "@/tool/registry"
import { Truncate } from "@/tool/truncate"
import { Worktree } from "@/worktree"
import { RuntimeFlags } from "@/effect/runtime-flags"
import { MoveSession } from "@coderrupee/core/control-plane/move-session"
import { Database } from "@coderrupee/core/database/database"
import { BlobService } from "@coderrupee/core/blob"
import { EnvSecret } from "@coderrupee/core/env-secret"
import { PushService } from "@coderrupee/core/push"
import { Credential } from "@coderrupee/core/credential"
import { AppNodeBuilderV1 } from "@/effect/app-node-builder-v1"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { httpClient } from "@coderrupee/core/effect/app-node-platform"
import { EventV2 } from "@coderrupee/core/event"
import { Location } from "@coderrupee/core/location"
import { ModelsDev } from "@coderrupee/core/models-dev"
import { Npm } from "@coderrupee/core/npm"
import { PermissionSaved } from "@coderrupee/core/permission/saved"
import { ProjectV2 } from "@coderrupee/core/project"
import { ProjectCopy } from "@coderrupee/core/project/copy"
import { PtyTicket } from "@coderrupee/core/pty/ticket"
import { PersistentPty } from "@coderrupee/core/persistent-pty"
import { ServerPairing } from "@coderrupee/server/pairing"
import { ServerInfo } from "@coderrupee/server/server-info"
import { Ripgrep } from "@coderrupee/core/ripgrep"
import { SessionProjector } from "@coderrupee/core/session/projector"
import { SessionV2 } from "@coderrupee/core/session"
import { SessionExecution } from "@coderrupee/core/session/execution"
import * as SessionExecutionLocal from "@coderrupee/core/session/execution/local"
import { lazy } from "@/util/lazy"
import { CorsConfig, isAllowedCorsOrigin, type CorsOptions } from "@coderrupee/server/cors"
import { serveUIEffect } from "@/server/shared/ui"
import { ServerAuth } from "@/server/auth"
import { Team } from "@/server/team"
import { isLoopbackHost } from "@/server/shared/attach"
import { InstanceHttpApi, RootHttpApi } from "./api"
import { ServerApi as Api } from "./api"
import { PublicApi } from "./public"
import {
  authorizationLayer,
  authorizationRouterMiddleware,
  ptyConnectAuthorizationLayer,
  serverAuthorizationLayer,
} from "./middleware/authorization"
import { EventApi } from "./groups/event"
import { PtyConnectApi } from "./groups/pty"
import { TeamApi } from "./groups/team"
import { eventHandlers } from "./handlers/event"
import { configHandlers } from "./handlers/config"
import { controlHandlers } from "./handlers/control"
import { controlPlaneHandlers } from "./handlers/control-plane"
import { experimentalHandlers } from "./handlers/experimental"
import { fileHandlers } from "./handlers/file"
import { globalHandlers } from "./handlers/global"
import { instanceHandlers } from "./handlers/instance"
import { mcpHandlers } from "./handlers/mcp"
import { permissionHandlers } from "./handlers/permission"
import { projectHandlers } from "./handlers/project"
import { configV2Handlers } from "./handlers/config-v2"
import { mcpV2Handlers } from "./handlers/mcp-v2"
import { ShellService } from "@/shell/service"
import { shellV2Handlers } from "./handlers/shell-v2"
import { worktreeV2Handlers } from "./handlers/worktree-v2"
import { projectV2Handlers } from "./handlers/project-v2"
import { vcsV2Handlers } from "./handlers/vcs-v2"
import { projectCopyHandlers } from "./handlers/project-copy"
import { providerHandlers } from "./handlers/provider"
import { ptyConnectHandlers, ptyHandlers } from "./handlers/pty"
import { questionHandlers } from "./handlers/question"
import { sessionHandlers } from "./handlers/session"
import { scheduleHandlers } from "./handlers/schedule"
import { automationHandlers } from "./handlers/automation"
import { syncHandlers } from "./handlers/sync"
import { teamHandlers } from "./handlers/team"
import { tuiHandlers } from "./handlers/tui"
import { handlers } from "./handlers/server-handlers"
import { pluginV2Handlers } from "./handlers/plugin-v2"
import { buildLocationServiceMap, LocationServiceMap } from "@coderrupee/core/location-services"
import { AbsolutePath } from "@coderrupee/core/schema"
import { layer as locationLayer } from "@coderrupee/server/location"
import { sessionLocationLayer } from "@coderrupee/server/middleware/session-location"
import { PtyEnvironment } from "@coderrupee/server/pty-environment"
import { schemaErrorLayer as v2SchemaErrorLayer } from "@coderrupee/server/middleware/schema-error"
import { workspaceHandlers } from "./handlers/workspace"
import { instanceContextLayer } from "./middleware/instance-context"
import { workspaceRoutingLayer } from "./middleware/workspace-routing"
import { disposeMiddleware } from "./lifecycle"
import { memoMap } from "@coderrupee/core/effect/memo-map"
import { compressionLayer } from "./middleware/compression"
import { corsVaryFix } from "./middleware/cors-vary"
import { errorLayer } from "./middleware/error"
import { fenceLayer } from "./middleware/fence"
import { schemaErrorLayer } from "./middleware/schema-error"

export const context = Context.makeUnsafe<unknown>(new Map())

const cors = (corsOptions?: CorsOptions) =>
  HttpRouter.middleware(
    HttpMiddleware.cors({
      allowedOrigins: (origin) => isAllowedCorsOrigin(origin, corsOptions),
      maxAge: 86_400,
    }),
    { global: true },
  )

// Route tree:
// - rootApiRoutes: typed /global/* and control routes; auth is declared by RootHttpApi.
// - eventApiRoutes: typed SSE route with instance routing context and its existing API contract.
// - ptyConnectApiRoutes: typed WebSocket upgrade route with ticket-aware auth.
// - instanceApiRoutes: remaining typed instance routes.
// - uiRoute: raw catch-all fallback; auth is router middleware so public static assets can bypass it.
const httpApiAuthLayer = authorizationLayer.pipe(Layer.provide(ServerAuth.Config.layer))
const ptyConnectHttpApiAuthLayer = ptyConnectAuthorizationLayer.pipe(Layer.provide(ServerAuth.Config.layer))
const serverHttpApiAuthLayer = serverAuthorizationLayer.pipe(Layer.provide(ServerAuth.Config.layer))
const workspaceRoutingLive = workspaceRoutingLayer.pipe(Layer.provide(Socket.layerWebSocketConstructorGlobal))
const rootApiRoutes = HttpApiBuilder.layer(RootHttpApi).pipe(
  Layer.provide([controlHandlers, controlPlaneHandlers, globalHandlers]),
  Layer.provide(schemaErrorLayer),
  Layer.provide(httpApiAuthLayer),
)
const teamApiRoutes = HttpApiBuilder.layer(TeamApi).pipe(
  Layer.provide(teamHandlers),
  Layer.provide(schemaErrorLayer),
  Layer.provide(httpApiAuthLayer),
)
const eventApiRoutes = HttpApiBuilder.layer(EventApi).pipe(
  Layer.provide(eventHandlers),
  Layer.provide([httpApiAuthLayer, workspaceRoutingLive, instanceContextLayer]),
)
const ptyConnectApiRoutes = HttpApiBuilder.layer(PtyConnectApi).pipe(
  Layer.provide(ptyConnectHandlers),
  Layer.provide([ptyConnectHttpApiAuthLayer, workspaceRoutingLive, instanceContextLayer]),
)
const instanceApiRoutes = HttpApiBuilder.layer(InstanceHttpApi).pipe(
  Layer.provide([
    configHandlers,
    experimentalHandlers,
    fileHandlers,
    instanceHandlers,
    mcpHandlers,
    projectHandlers,
    projectCopyHandlers,
    ptyHandlers,
    questionHandlers,
    permissionHandlers,
    providerHandlers,
    sessionHandlers,
    scheduleHandlers,
    syncHandlers,
    tuiHandlers,
    workspaceHandlers,
  ]),
)

const instanceRoutes = instanceApiRoutes.pipe(
  Layer.provide([httpApiAuthLayer, workspaceRoutingLive, instanceContextLayer, schemaErrorLayer]),
)

// `OpenApi.fromApi` is non-trivial; defer until /doc is actually hit so
// processes that never serve it (CLI, scripts) don't pay at module load.
// `HttpServerResponse.jsonUnsafe` runs JSON.stringify eagerly, so caching
// the response also caches the serialized body — every /doc request reuses
// the same Uint8Array instead of re-stringifying the spec.
const docResponse = lazy(() => HttpServerResponse.jsonUnsafe(OpenApi.fromApi(PublicApi)))

type RouteRequirements =
  | HttpRouter.HttpRouter
  | HttpRouter.Request<"Error", unknown>
  | HttpRouter.Request<"GlobalError", unknown>
  | HttpRouter.Request<"Requires", unknown>
  | HttpRouter.Request<"GlobalRequires", never>

const app = LayerNode.group([
  Npm.node,
  FSUtil.node,
  Database.node,
  Credential.node,
  BlobService.node,
  EnvSecret.node,
  PushService.node,
  Auth.node,
  Account.node,
  Config.node,
  Env.node,
  Git.node,
  Ripgrep.node,
  Storage.node,
  Snapshot.node,
  Plugin.node,
  ModelsDev.node,
  Provider.node,
  ProviderAuth.node,
  Agent.node,
  Skill.node,
  Discovery.node,
  Question.node,
  Permission.node,
  PermissionSaved.node,
  Todo.node,
  Goal.node,
  Session.node,
  Schedule.node,
  SessionProjector.node,
  SessionStatus.node,
  EventV2Bridge.node,
  BackgroundJob.node,
  RuntimeFlags.node,
  Team.node,
  SessionRunState.node,
  SessionProcessor.node,
  SessionCompaction.node,
  SessionRevert.node,
  SessionSummary.node,
  SessionPrompt.node,
  Instruction.node,
  LLM.node,
  LSP.node,
  MCP.node,
  McpAuth.node,
  Command.node,
  Truncate.node,
  ToolRegistry.node,
  Format.node,
  Project.node,
  Vcs.node,
  Workspace.node,
  Worktree.node,
  Installation.node,
  ShareNext.node,
  SessionShare.node,
  InstanceStore.node,
  httpClient,
  EventV2.node,
  ProjectV2.node,
  ProjectCopy.node,
  PtyTicket.node,
  PersistentPty.node,
  ServerPairing.node,
])

export function createRoutes(
  options?: CorsOptions & { hostname?: string; serverUrl?: () => string | undefined },
): Layer.Layer<never, EffectConfig.ConfigError, RouteRequirements> {
  const locationServiceMapV2 = buildLocationServiceMap()
  const teamPolicy = Team.policy(!isLoopbackHost(options?.hostname))

  const docRoute = HttpRouter.use((router) => router.add("GET", "/doc", () => Effect.succeed(docResponse()))).pipe(
    Layer.provide(authorizationRouterMiddleware.layer.pipe(Layer.provide(ServerAuth.Config.layer))),
    Layer.provide(teamPolicy),
  )

  const uiRoute = HttpRouter.use((router) =>
    Effect.gen(function* () {
      const fs = yield* FSUtil.Service
      const client = yield* HttpClient.HttpClient
      const flags = yield* RuntimeFlags.Service
      yield* router.add("*", "/*", (request) =>
        serveUIEffect(request, { fs, client, disableEmbeddedWebUi: flags.disableEmbeddedWebUi }),
      )
    }),
  ).pipe(
    Layer.provide(authorizationRouterMiddleware.layer.pipe(Layer.provide(ServerAuth.Config.layer))),
    Layer.provide(teamPolicy),
  )

  // The v2 API gets the same per-user gate as the v1 routes; its own layer only knows the shared password.
  const serverRoutes = HttpApiBuilder.layer(Api).pipe(
    Layer.provide([handlers, pluginV2Handlers, projectV2Handlers, vcsV2Handlers, mcpV2Handlers, configV2Handlers, worktreeV2Handlers, shellV2Handlers, automationHandlers]),
    Layer.provideMerge(ShellService.layer),
    Layer.provide(PluginPtyEnvironment.layer),
    Layer.provide(ServerInfo.layer(() => ServerInfo.connectionURLs(options?.serverUrl?.(), options?.hostname))),
    Layer.provide(ServerAuth.Config.layer),
    Layer.provide([serverHttpApiAuthLayer, v2SchemaErrorLayer]),
    Layer.provide(authorizationRouterMiddleware.layer.pipe(Layer.provide(ServerAuth.Config.layer))),
    Layer.provide(teamPolicy),
  )

  return Layer.mergeAll(
    rootApiRoutes,
    teamApiRoutes,
    eventApiRoutes,
    ptyConnectApiRoutes,
    instanceRoutes,
    serverRoutes,
    docRoute,
    uiRoute,
  ).pipe(
    Layer.provide(teamPolicy),
    Layer.provide([
      errorLayer,
      compressionLayer,
      corsVaryFix,
      fenceLayer,
      cors(options),
      AppNodeBuilderV1.build(MoveSession.node, [[LocationServiceMap.node, locationServiceMapV2]]),
      HttpServer.layerServices,
    ]),
    Layer.provide(Layer.succeed(CorsConfig)(options)),
    Layer.provide(sessionLocationLayer),
    Layer.provide(locationLayer),
    Layer.provide(PtyEnvironment.layer),
    Layer.provide(
      AppNodeBuilderV1.build(LayerNode.group([SessionV2.node, SessionTransfer.node, SessionStats.node]), [
        [LocationServiceMap.node, locationServiceMapV2],
        [SessionExecution.node, SessionExecutionLocal.node],
      ]),
    ),
    Layer.provide(locationServiceMapV2),

    Layer.provide(
      AppNodeBuilderV1.build(app, [
        [LocationServiceMap.node, locationServiceMapV2],
        [Location.node, Location.boundNode(Location.Ref.make({ directory: AbsolutePath.make(process.cwd()) }))],
      ]),
    ),
    // Must stay last: layers provided later in this pipe build beneath earlier ones,
    // so Observability must come after every service graph. Otherwise eagerly forked
    // fibers (e.g. the ModelsDev background refresh) capture Effect's default stdout
    // logger and corrupt the TUI (#34730).
    Layer.provideMerge(Observability.layer),
  )
}

export const routes = createRoutes()

export const webHandler = lazy(() =>
  HttpRouter.toWebHandler(routes, {
    disableLogger: true,
    memoMap,
    middleware: disposeMiddleware,
  }),
)

export * as HttpApiApp from "./server"
