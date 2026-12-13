import { HttpApiBuilder } from "effect/http-api"
import { Effect } from "effect"
import { Api } from "../api"
import { response } from "../location"

export const UsageHandler = HttpApiBuilder.group(Api, "server.usage", (handlers) =>
  handlers.handle("usage.limits", () => response(Effect.succeed(null))),
)
