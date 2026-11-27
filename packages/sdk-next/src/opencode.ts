import { CoderRupee } from "@coderrupee/client/effect"
import { NodeFileSystem, NodeHttpPlatform, NodePath } from "@effect/platform-node"
import { AppNodeBuilder } from "@coderrupee/core/effect/app-node-builder"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { PermissionSaved } from "@coderrupee/core/permission/saved"
import { ApplicationTools } from "@coderrupee/core/tool/application-tools"
import { createEmbeddedRoutes } from "@coderrupee/server/routes"
import { Context, Effect, Layer, Scope } from "effect"
import { Etag, FetchHttpClient, HttpRouter, HttpServer } from "effect/http"

export const create = Effect.fn("CoderRupee.create")(function* () {
  const scope = yield* Scope.Scope
  const memoMap = yield* Layer.makeMemoMap
  const context = yield* Layer.buildWithMemoMap(
    AppNodeBuilder.build(LayerNode.group([ApplicationTools.node, PermissionSaved.node])),
    memoMap,
    scope,
  )
  const tools = Context.get(context, ApplicationTools.Service)
  const permissions = Context.get(context, PermissionSaved.Service)
  const web = yield* Effect.acquireRelease(
    Effect.sync(() =>
      HttpRouter.toWebHandler(
        createEmbeddedRoutes().pipe(
          HttpRouter.provideRequest(Layer.succeed(PermissionSaved.Service, permissions)),
          Layer.provide(HttpServer.layerServices),
          Layer.provide([
            NodeFileSystem.layer,
            NodePath.layer,
            NodeHttpPlatform.layer,
            HttpRouter.layer,
            Etag.layer,
          ]),
        ),
        { disableLogger: true, memoMap },
      ),
    ),
    (web) => Effect.promise(web.dispose),
  )
  // SAFETY: the app node builder resolves its own dependency graph, so the embedded router keeps no
  // external service requirements even though the erased layer type cannot prove it.
  // oxlint-disable-next-line typescript-eslint/no-unsafe-type-assertion
  const handler = web.handler as (request: Request) => Promise<Response>
  const fetch = Object.assign((input: RequestInfo | URL, init?: RequestInit) => handler(new Request(input, init)), {
    preconnect: () => undefined,
  }) satisfies typeof globalThis.fetch
  const client = yield* CoderRupee.make({ baseUrl: "http://coderrupee.local" }).pipe(
    Effect.provide(FetchHttpClient.layer),
    Effect.provideService(FetchHttpClient.Fetch, fetch),
  )
  return {
    ...client,
    tools: { register: tools.register },
  }
})

export type Interface = Effect.Success<ReturnType<typeof create>>

export class Service extends Context.Service<Service, Interface>()("@coderrupee/sdk-next/CoderRupee") {}

export const layer = Layer.effect(Service, create())
