import { Mcp } from "@coderrupee/schema/mcp"
import { Location } from "@coderrupee/core/location"
import { InstanceStore } from "@/project/instance-store"
import { MCP } from "@/mcp"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { response } from "@coderrupee/server/location"
import { ServerApi as Api } from "../api"

// MCP servers and their resource catalog for the v2 API. The MCP service is
// instance-scoped (it reads InstanceState), so it is resolved inside the instance for
// the requested location rather than at layer-build time.
export const mcpV2Handlers = HttpApiBuilder.group(Api, "server.mcp", (handlers) => {
  const at = <A, E>(effect: Effect.Effect<A, E, MCP.Service>) =>
    Effect.gen(function* () {
      const location = yield* Location.Service
      const instances = yield* InstanceStore.Service
      return yield* instances.provide({ directory: location.directory }, Effect.flatMap(MCP.Service, () => effect))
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
