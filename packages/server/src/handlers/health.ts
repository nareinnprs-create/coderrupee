import { InstallationVersion } from "@coderrupee/core/installation/version"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import os from "node:os"
import { Api } from "../api"

export const HealthHandler = HttpApiBuilder.group(Api, "server.health", (handlers) =>
  handlers
    .handle("health.get", () => Effect.succeed({ healthy: true as const }))
    // The CLI service registry, WSL sidecars and SSH servers identify a running server through this.
    .handle("health.info", () =>
      Effect.succeed({
        version: InstallationVersion,
        pid: process.pid,
        hostname: os.hostname(),
        urls: [] as Array<string>,
        paths: { tmp: os.tmpdir() },
      }),
    ),
)
