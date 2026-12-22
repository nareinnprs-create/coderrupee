import { Mcp } from "@coderrupee/schema/mcp"
import { McpEvent } from "@coderrupee/schema/mcp-event"
import { ConfigMCPV1 } from "@coderrupee/core/v1/config/mcp"
import { EventV2 } from "@coderrupee/core/event"
import { Location } from "@coderrupee/core/location"
import { InstanceStore } from "@/project/instance-store"
import { Config } from "@/config/config"
import { MCP } from "@/mcp"
import { ForbiddenError, InvalidRequestError } from "@coderrupee/protocol/errors"
import { Effect } from "effect"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import { response } from "@coderrupee/server/location"
import { ServerApi as Api } from "../api"

function toConfigV1(config: Mcp.ServerConfig): ConfigMCPV1.Info {
  if (config.type === "local") {
    const timeout = config.timeout?.startup ?? config.timeout?.catalog ?? config.timeout?.execution
    return {
      type: "local",
      command: [...config.command],
      ...(config.cwd === undefined ? {} : { cwd: config.cwd }),
      ...(config.environment === undefined ? {} : { environment: config.environment }),
      ...(config.disabled === undefined ? {} : { enabled: !config.disabled }),
      ...(timeout === undefined ? {} : { timeout }),
    }
  }
  const timeout = config.timeout?.startup ?? config.timeout?.catalog ?? config.timeout?.execution
  return {
    type: "remote",
    url: config.url,
    ...(config.headers === undefined ? {} : { headers: config.headers }),
    ...(config.oauth === undefined
      ? {}
      : config.oauth === false
        ? { oauth: false as const }
        : {
            oauth: {
              ...(config.oauth.client_id === undefined ? {} : { clientId: config.oauth.client_id }),
              ...(config.oauth.client_secret === undefined ? {} : { clientSecret: config.oauth.client_secret }),
              ...(config.oauth.scope === undefined ? {} : { scope: config.oauth.scope }),
              ...(config.oauth.callback_port === undefined ? {} : { callbackPort: config.oauth.callback_port }),
              ...(config.oauth.redirect_uri === undefined ? {} : { redirectUri: config.oauth.redirect_uri }),
            },
          }),
    ...(config.disabled === undefined ? {} : { enabled: !config.disabled }),
    ...(timeout === undefined ? {} : { timeout }),
  }
}

// MCP servers and their resource catalog for the v2 API. The MCP service is
// instance-scoped (it reads InstanceState), so it is resolved inside the instance for
// the requested location rather than at layer-build time.
export const mcpV2Handlers = HttpApiBuilder.group(Api, "server.mcp", (handlers) => {
  const at = <A, E>(effect: Effect.Effect<A, E, MCP.Service | Config.Service>) =>
    Effect.gen(function* () {
      const location = yield* Location.Service
      const instances = yield* InstanceStore.Service
      return yield* instances.provide({ directory: location.directory }, effect)
    })

  const publishMcp = (server: string, event: string) =>
    Effect.gen(function* () {
      const events = yield* EventV2.Service
      yield* events.publish(McpEvent.StatusChanged, { server }).pipe(Effect.ignore)
      yield* events.publish(McpEvent.ResourcesChanged, { server }).pipe(Effect.ignore)
      yield* events
        .publish(McpEvent.ExperimentalEvent, {
          id: crypto.randomUUID(),
          server,
          name: event,
          eventId: `${server}:${event}:${Date.now()}`,
          timestamp: new Date().toISOString(),
          data: { event },
          cursor: null,
        })
        .pipe(Effect.ignore)
    })

  const notFound = (error: { name: string }) =>
    Effect.fail(new InvalidRequestError({ message: `MCP server not found: ${error.name}`, field: "server" }))

  const ensureMcpApps = Effect.gen(function* () {
    const config = yield* Config.Service
    const info = yield* config.get()
    const flags = process.env.CODERRUPEE_FLAGS?.split(",").map((item) => item.trim()) ?? []
    const enabled =
      process.env.CODERRUPEE_ENABLE_MCP_APPS === "1" ||
      info.experimental?.mcp_apps === true ||
      info.experimental?.flags?.mcp_apps === true ||
      flags.includes("mcp_apps")
    if (!enabled) {
      return yield* Effect.fail(
        new ForbiddenError({ message: "MCP Apps are disabled; enable experimental.flags.mcp_apps or CODERRUPEE_ENABLE_MCP_APPS=1" }),
      )
    }
  })

  return handlers
    .handle("mcp.list", () =>
      response(
        at(
          Effect.flatMap(MCP.Service, (mcp) =>
            Effect.map(mcp.status(), (status) =>
              Object.entries(status).map(([name, value]) => Mcp.Server.make({ name, status: toMcpStatus(value) })),
            ),
          ),
        ),
      ),
    )
    .handle("mcp.resource.catalog", () =>
      response(
        at(
          Effect.flatMap(MCP.Service, (mcp) =>
            Effect.gen(function* () {
              const [resources, templates] = yield* Effect.all([mcp.resources(), mcp.resourceTemplates()], {
                concurrency: "unbounded",
              })
              return Mcp.ResourceCatalog.make({
                resources: Object.values(resources).map((item) =>
                  Mcp.Resource.make({
                    server: item.client,
                    name: item.name,
                    uri: item.uri,
                    description: item.description,
                    mimeType: item.mimeType,
                  }),
                ),
                templates: Object.values(templates).map((item) =>
                  Mcp.ResourceTemplate.make({
                    server: item.client,
                    name: item.name,
                    uriTemplate: item.uriTemplate,
                    description: item.description,
                    mimeType: item.mimeType,
                  }),
                ),
              })
            }),
          ),
        ),
      ),
    )
    .handle("mcp.resource.read", (ctx) =>
      response(
        at(
          Effect.flatMap(MCP.Service, (mcp) =>
            Effect.gen(function* () {
              const clients = yield* mcp.clients()
              for (const name of Object.keys(clients)) {
                const result = yield* mcp.readResource(name, ctx.query.uri).pipe(Effect.catch(() => Effect.succeed(undefined)))
                if (!result) continue
                const contents = (result.contents ?? []).flatMap((item) => {
                  const uri = typeof item.uri === "string" ? item.uri : ctx.query.uri
                  if ("text" in item && typeof item.text === "string") {
                    return [
                      Mcp.ResourceContentPart.make({
                        type: "text" as const,
                        uri,
                        text: item.text,
                        ...(typeof item.mimeType === "string" ? { mimeType: item.mimeType } : {}),
                        ...(typeof (item as { _meta?: unknown })._meta === "object" && (item as { _meta?: unknown })._meta !== null
                          ? { _meta: (item as { _meta: Record<string, unknown> })._meta }
                          : {}),
                      }),
                    ]
                  }
                  if ("blob" in item && typeof item.blob === "string") {
                    return [
                      Mcp.ResourceContentPart.make({
                        type: "blob" as const,
                        uri,
                        blob: item.blob,
                        ...(typeof item.mimeType === "string" ? { mimeType: item.mimeType } : {}),
                        ...(typeof (item as { _meta?: unknown })._meta === "object" && (item as { _meta?: unknown })._meta !== null
                          ? { _meta: (item as { _meta: unknown })._meta as Record<string, unknown> }
                          : {}),
                      }),
                    ]
                  }
                  return []
                })
                return Mcp.ResourceContent.make({ server: name, uri: ctx.query.uri, contents })
              }
              return yield* new InvalidRequestError({
                message: `MCP resource not found: ${ctx.query.uri}`,
                field: "uri",
              })
            }),
          ),
        ),
      ),
    )
    .handle("mcp.app.call", (ctx) =>
      response(
        at(
          Effect.gen(function* () {
            yield* ensureMcpApps
            const mcp = yield* MCP.Service
            if (!mcp.callTool) {
              return yield* new InvalidRequestError({ message: "MCP tool calls are unavailable", field: "server" })
            }
            const result = yield* mcp.callTool(ctx.params.server, ctx.payload.name, ctx.payload.arguments ?? undefined)
            if (!result) {
              return yield* new InvalidRequestError({
                message: `MCP server unavailable or tool call failed: ${ctx.params.server}/${ctx.payload.name}`,
                field: "server",
              })
            }
            const content = ((result.content ?? []) as Array<Record<string, unknown>>).map((item) => ({ ...item }))
            return {
              isError: result.isError === true,
              content,
              ...(result.structuredContent === undefined ? {} : { structuredContent: result.structuredContent }),
              ...(result._meta === undefined ? {} : { _meta: result._meta }),
            }
          }),
        ),
      ),
    )
    .handle("mcp.app.resource", (ctx) =>
      response(
        at(
          Effect.gen(function* () {
            yield* ensureMcpApps
            const mcp = yield* MCP.Service
            const result = yield* mcp.readResource(ctx.params.server, ctx.payload.uri)
            if (!result) {
              return yield* new InvalidRequestError({
                message: `MCP resource not found: ${ctx.payload.uri}`,
                field: "uri",
              })
            }
            const contents = (result.contents ?? []).flatMap((item) => {
              const uri = typeof item.uri === "string" ? item.uri : ctx.payload.uri
              if ("text" in item && typeof item.text === "string") {
                return [
                  Mcp.ResourceContentPart.make({
                    type: "text" as const,
                    uri,
                    text: item.text,
                    ...(typeof item.mimeType === "string" ? { mimeType: item.mimeType } : {}),
                  }),
                ]
              }
              if ("blob" in item && typeof item.blob === "string") {
                return [
                  Mcp.ResourceContentPart.make({
                    type: "blob" as const,
                    uri,
                    blob: item.blob,
                    ...(typeof item.mimeType === "string" ? { mimeType: item.mimeType } : {}),
                  }),
                ]
              }
              return []
            })
            return Mcp.ResourceContent.make({ server: ctx.params.server, uri: ctx.payload.uri, contents })
          }),
        ),
      ),
    )
    .handle("mcp.add", (ctx) =>
      Effect.gen(function* () {
        const server = ctx.params.server
        const config = toConfigV1(ctx.payload.config)
        yield* at(
          Effect.gen(function* () {
            const mcp = yield* MCP.Service
            const configSvc = yield* Config.Service
            yield* mcp.add(server, config)
            yield* configSvc.updateGlobal({ mcp: { [server]: config } }).pipe(Effect.ignore)
          }),
        )
        yield* publishMcp(server, "config.updated")
        return HttpApiSchema.NoContent.make()
      }),
    )
    .handle("mcp.remove", (ctx) =>
      Effect.gen(function* () {
        const server = ctx.params.server
        yield* at(
          Effect.gen(function* () {
            const mcp = yield* MCP.Service
            const configSvc = yield* Config.Service
            yield* mcp.remove(server).pipe(Effect.catchTag("MCP.NotFoundError", () => Effect.void))
            const global = yield* configSvc.getGlobal()
            const next = Object.fromEntries(Object.entries(global.mcp ?? {}).filter(([name]) => name !== server))
            yield* configSvc
              .updateGlobal({ mcp: { ...next, [server]: undefined } as unknown as Record<string, ConfigMCPV1.Info> })
              .pipe(Effect.ignore)
          }),
        )
        yield* publishMcp(server, "config.removed")
        return HttpApiSchema.NoContent.make()
      }),
    )
    .handle("mcp.connect", (ctx) =>
      Effect.gen(function* () {
        const server = ctx.params.server
        yield* at(
          Effect.flatMap(MCP.Service, (mcp) =>
            mcp.connect(server).pipe(Effect.catchTag("MCP.NotFoundError", notFound)),
          ),
        )
        yield* publishMcp(server, "connected")
        return HttpApiSchema.NoContent.make()
      }),
    )
    .handle("mcp.disconnect", (ctx) =>
      Effect.gen(function* () {
        const server = ctx.params.server
        yield* at(
          Effect.flatMap(MCP.Service, (mcp) =>
            mcp.disconnect(server).pipe(Effect.catchTag("MCP.NotFoundError", notFound)),
          ),
        )
        yield* publishMcp(server, "disconnected")
        return HttpApiSchema.NoContent.make()
      }),
    )
})

// The local MCP status has `needs_auth` without an error and a separate
// `needs_client_registration`; the wire status carries an error on both.
function toMcpStatus(value: MCP.Status): typeof Mcp.Status.Type {
  switch (value.status) {
    case "connected":
      return { status: "connected" }
    case "disabled":
      return { status: "disabled" }
    case "failed":
      return { status: "failed", error: value.error }
    case "needs_auth":
      return { status: "needs_auth", error: "" }
    case "needs_client_registration":
      return { status: "needs_auth", error: value.error }
  }
}
