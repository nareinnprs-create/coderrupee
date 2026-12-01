import { Shell } from "@coderrupee/core/shell"
import { Location } from "@coderrupee/core/location"
import { InstanceStore } from "@/project/instance-store"
import { Config } from "@/config/config"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { ServerApi as Api } from "../api"

// The renderer reads the config documents and the shells available on the machine.
// Config is listed in the location services but still reads InstanceState, so the handler
// needs the location (from LocationMiddleware) *and* an instance for that directory.
export const configV2Handlers = HttpApiBuilder.group(Api, "server.config", (handlers) =>
  handlers
    .handle("config.get", () =>
      Effect.gen(function* () {
        const location = yield* Location.Service
        const instances = yield* InstanceStore.Service
        return yield* instances.provide(
          { directory: location.directory },
          Effect.flatMap(Config.Service, (config) =>
            Effect.map(config.get(), (info) => [{ type: "document" as const, info }]),
          ),
        )
      }),
    )
    .handle("config.shells", () => Effect.promise(() => Shell.list())),
)
