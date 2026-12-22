import { Config } from "@/config/config"
import { InstanceStore } from "@/project/instance-store"
import { Location } from "@coderrupee/core/location"
import { Agent as AgentSchema } from "@coderrupee/schema/agent"
import { Model as ModelSchema } from "@coderrupee/schema/model"
import { Provider as ProviderSchema } from "@coderrupee/schema/provider"
import { ResourceNotFoundError } from "@coderrupee/protocol/errors"
import { response } from "@coderrupee/server/location"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { ServerApi as Api } from "../api"

// The desktop composer needs at least one agent to send a prompt. Resolving the runtime agent
// service from this request path blocks on provider startup in the packaged app, and the
// catalog-backed handler returns nothing, so this serves the configured default agent.
const modelRef = (value: string | undefined) => {
  if (!value) return undefined
  const [providerID, ...rest] = value.split("/")
  if (!providerID || rest.length === 0) return undefined
  return { id: ModelSchema.ID.make(rest.join("/")), providerID: ProviderSchema.ID.make(providerID) }
}

export const agentV2Handlers = HttpApiBuilder.group(Api, "server.agent", (handlers) => {
  const at = <A, E>(effect: Effect.Effect<A, E, Config.Service>) =>
    Effect.gen(function* () {
      const location = yield* Location.Service
      const instances = yield* InstanceStore.Service
      return yield* instances.provide({ directory: location.directory }, Effect.flatMap(Config.Service, () => effect))
    })

  const list = () =>
    at(
      Effect.flatMap(Config.Service, (config) =>
        Effect.map(config.get(), (info) => {
          const id = info.default_agent ?? "build"
          const configured = info.agent?.[id]
          return [
            {
              id: AgentSchema.ID.make(id),
              model: modelRef(typeof configured?.model === "string" ? configured.model : info.model),
              request: { headers: {}, body: {} },
              system: configured?.prompt,
              description: configured?.description ?? "Default coding agent",
              mode: "primary" as const,
              hidden: false,
              permissions: [],
            },
          ]
        }),
      ),
    )

  return handlers
    .handle("agent.list", () => response(list()))
    .handle("agent.get", (ctx) =>
      response(
        list().pipe(
          Effect.flatMap((agents) => {
            const match = agents.find((agent) => agent.id === ctx.params.agentID)
            return match
              ? Effect.succeed(match)
              : Effect.fail(
                  new ResourceNotFoundError({
                    resource: "agent",
                    id: String(ctx.params.agentID),
                    message: `Agent not found: ${ctx.params.agentID}`,
                  }),
                )
          }),
        ),
      ),
    )
})
