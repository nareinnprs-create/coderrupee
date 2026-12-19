import { InstallationVersion } from "@coderrupee/core/installation/version"
import { Duration, Effect } from "effect"
import { HttpServerRequest, HttpServerResponse } from "effect/http"
import { HttpApiBuilder } from "effect/http-api"
import { UnauthorizedError } from "@coderrupee/protocol/errors"
import os from "node:os"
import { Api } from "../api"
import { ServerAuth } from "../auth"
import { ServerInfo } from "../server-info"
import { ServerPairing } from "../pairing"

export const HealthHandler = HttpApiBuilder.group(Api, "server.health", (handlers) =>
  Effect.gen(function* () {
    const pairing = yield* ServerPairing.Service
    const auth = yield* ServerAuth.Config
    const info = yield* ServerInfo.Service

    return handlers
      .handle("health.get", () => Effect.succeed({ healthy: true as const }))
      // The CLI service registry, WSL sidecars and SSH servers identify a running server through this.
      .handle("health.info", () =>
        Effect.succeed({
          version: InstallationVersion,
          pid: process.pid,
          hostname: os.hostname(),
          urls: [...info.urls()],
          paths: { tmp: os.tmpdir() },
        }),
      )
      .handle("health.pair", () => pairing.issue())
      .handle(
        "health.connect",
        Effect.fn("server.health.connect")(function* (ctx) {
          const request = yield* HttpServerRequest.HttpServerRequest
          // Browser navigations ask for HTML; everything else is an API client that wants the token.
          const browser = request.headers.accept?.includes("text/html") === true
          const token = (yield* pairing.consume(ctx.params.code)) ? ServerAuth.issueSession(auth) : undefined
          if (token === undefined) {
            if (!browser) return yield* new UnauthorizedError({ message: "Pairing link expired or already used" })
            return HttpServerResponse.text(
              "This pairing link expired or was already used. Run `coderrupee pair` to get a new one.",
              { status: 401 },
            )
          }
          if (!browser) return { token }
          return HttpServerResponse.redirect("/").pipe(
            HttpServerResponse.setCookieUnsafe(ServerAuth.sessionCookieName(request.headers.host), token, {
              path: "/",
              httpOnly: true,
              sameSite: "lax",
              maxAge: Duration.seconds(ServerAuth.SESSION_TTL_SECONDS),
            }),
          )
        }),
      )
  }),
)
