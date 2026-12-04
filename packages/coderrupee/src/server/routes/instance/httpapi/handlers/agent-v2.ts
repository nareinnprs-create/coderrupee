import { Agent } from "@/agent/agent"
import { InstanceStore } from "@/project/instance-store"
import { Location } from "@coderrupee/core/location"
import { Agent as AgentSchema } from "@coderrupee/schema/agent"
import { response } from "@coderrupee/server/location"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { ServerApi as Api } from "../api"

// The v2 agent list is served from the runtime agents, which own the built-ins and the config
// entries. The catalog-backed handler returned an empty list, so the desktop composer could never
// resolve a model. The service is instance-scoped, so it is resolved inside the requested location.
export const agentV2Handlers = HttpApiBuilder.group(Api, "server.agent", (handlers) => {
  const at = <A, E>(effect: Effect.Effect<A, E, Agent.Service>) =>
    Effect.gen(function* () {
      const location = yield* Location.Service
      const instances = yield* InstanceStore.Service
      return yield* instances.provide({ directory: location.directory }, Effect.flatMap(Agent.Service, () => effect))
    })

  return handlers.handle("agent.list", () =>
    response(
      at(
        Effect.flatMap(Agent.Service, (agent) =>
          Effect.map(agent.list(), (list) =>
            list.map((item) => ({
              id: AgentSchema.ID.make(item.name),
              model: item.model ? { id: item.model.modelID, providerID: item.model.providerID } : undefined,
              request: { headers: {}, body: {} },
              system: item.prompt,
              description: item.description,
              mode: item.mode,
              hidden: item.hidden ?? false,
              steps: item.steps === undefined ? undefined : Math.max(1, Math.round(item.steps)),
              permissions: (item.permission ?? []).map((rule) => ({
                action: rule.permission,
                resource: rule.pattern,
                effect: rule.action,
              })),
            })),
          ),
        ),
      ),
    ),
  )
})
