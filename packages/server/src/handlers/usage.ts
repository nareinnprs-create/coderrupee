import { HttpApiBuilder } from "effect/http-api"
import { Effect } from "effect"
import { Api } from "../api"
import { response } from "../location"

// Local builds have no Console workspace budgets; the client's signed-out state is the accurate
// response. Local session/project cost budgets are enforced separately by the session processor.
export const UsageHandler = HttpApiBuilder.group(Api, "server.usage", (handlers) =>
  handlers.handle("usage.limits", () => response(Effect.succeed(null))),
)
