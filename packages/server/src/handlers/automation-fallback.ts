import { ServiceUnavailableError } from "@coderrupee/protocol/errors"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "../api"

const unavailable = () =>
  Effect.fail(
    new ServiceUnavailableError({
      message: "Automations are served by the CoderRupee application server",
      service: "automation",
    }),
  )

export const AutomationFallbackHandler = HttpApiBuilder.group(Api, "server.automation", (handlers) =>
  handlers
    .handle("automation.list", unavailable)
    .handle("automation.create", unavailable)
    .handle("automation.get", unavailable)
    .handle("automation.update", unavailable)
    .handle("automation.remove", unavailable)
    .handle("automation.pause", unavailable)
    .handle("automation.resume", unavailable)
    .handle("automation.run", unavailable)
    .handle("automation.experimentalList", unavailable)
    .handle("automation.experimentalCreate", unavailable)
    .handle("automation.experimentalGet", unavailable)
    .handle("automation.experimentalUpdate", unavailable)
    .handle("automation.experimentalRemove", unavailable)
    .handle("automation.experimentalPause", unavailable)
    .handle("automation.experimentalResume", unavailable)
    .handle("automation.experimentalRun", unavailable),
)
