import { AgentV2 } from "@coderrupee/core/agent"
import { ResourceNotFoundError } from "@coderrupee/protocol/errors"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "../api"
import { response } from "../location"

export const AgentHandler = HttpApiBuilder.group(Api, "server.agent", (handlers) =>
  handlers
    .handle("agent.list", () =>
      Effect.gen(function* () {
        return yield* response(AgentV2.Service.use((agent) => agent.all()))
      }),
    )
    .handle("agent.get", (ctx) =>
      response(
        AgentV2.Service.use((agent) => agent.all()).pipe(
          Effect.flatMap((agents) => {
            const match = agents.find((item) => item.id === ctx.params.agentID)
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
    ),
)
