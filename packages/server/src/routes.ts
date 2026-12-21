import { Database } from "@coderrupee/core/database/database"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { httpClient } from "@coderrupee/core/effect/app-node-platform"
import { AppNodeBuilder } from "@coderrupee/core/effect/app-node-builder"
import { EventV2 } from "@coderrupee/core/event"
import { BackgroundJob } from "@coderrupee/core/background-job"
import { Credential } from "@coderrupee/core/credential"
import { PermissionSaved } from "@coderrupee/core/permission/saved"
import { PtyTicket } from "@coderrupee/core/pty/ticket"
import { PluginRegistry } from "@coderrupee/core/plugin/registry"
import { PersistentPty } from "@coderrupee/core/persistent-pty"
import { BlobService } from "@coderrupee/core/blob"
import { EnvSecret } from "@coderrupee/core/env-secret"
import { PushService } from "@coderrupee/core/push"
import { SessionV2 } from "@coderrupee/core/session"
import { SessionTransfer } from "@coderrupee/core/session/transfer"
import { SessionStats } from "@coderrupee/core/session/stats"
import { SessionExecution } from "@coderrupee/core/session/execution"
import { LocationServiceMap } from "@coderrupee/core/location-service-map"
import { SessionExecutionLocal } from "@coderrupee/core/session/execution/local"
import { ToolOutputStore } from "@coderrupee/core/tool-output-store"
import { HttpRouter, HttpServer } from "effect/http"
import { HttpApiBuilder } from "effect/http-api"
import { Layer, Option } from "effect"
import { Api } from "./api"
import { ServerAuth } from "./auth"
import { handlers } from "./handlers"
import { authorizationLayer } from "./middleware/authorization"
import { schemaErrorLayer } from "./middleware/schema-error"
import { PtyEnvironment } from "./pty-environment"
import { layer as locationLayer } from "./location"
import { sessionLocationLayer } from "./middleware/session-location"
import { ServerPairing } from "./pairing"
import { ServerInfo } from "./server-info"

const applicationServices = LayerNode.group([
  Database.node,
  EventV2.node,
  BackgroundJob.eventNode,
  httpClient,
  ToolOutputStore.cleanupNode,
  SessionV2.node,
  SessionTransfer.node,
  SessionStats.node,
  PermissionSaved.node,
  PtyTicket.node,
  PluginRegistry.node,
  PersistentPty.node,
  Credential.node,
  BlobService.node,
  EnvSecret.node,
  PushService.node,
  PtyEnvironment.node,
  LocationServiceMap.node,
  ServerPairing.node,
])

export function createRoutes(password?: string) {
  return makeRoutes(
    password
      ? ServerAuth.Config.configLayer({ username: "coderrupee", password: Option.some(password) })
      : ServerAuth.Config.layer,
  )
}

export function createEmbeddedRoutes() {
  return makeRoutes(ServerAuth.Config.configLayer({ username: "coderrupee", password: Option.none() }))
}

function makeRoutes<AuthError, AuthServices>(auth: Layer.Layer<ServerAuth.Config, AuthError, AuthServices>) {
  const serviceLayer = AppNodeBuilder.build(applicationServices, [[SessionExecution.node, SessionExecutionLocal.node]])

  return HttpApiBuilder.layer(Api, { openapiPath: "/openapi.json" }).pipe(
    Layer.provide(handlers),
    Layer.provide(sessionLocationLayer),
    Layer.provide(locationLayer),
    Layer.provide(authorizationLayer),
    Layer.provide(schemaErrorLayer),
    Layer.provide(ServerInfo.layer(() => [])),
    Layer.provide(auth),
    Layer.provide(serviceLayer),
  )
}

export const routes = createRoutes()

export const webHandler = () =>
  HttpRouter.toWebHandler(routes.pipe(Layer.provide(HttpServer.layerServices)), { disableLogger: true })
