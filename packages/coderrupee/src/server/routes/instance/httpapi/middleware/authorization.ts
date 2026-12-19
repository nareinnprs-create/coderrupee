import { ServerAuth } from "@/server/auth"
import { Team } from "@/server/team"
import { ATTACH_TOKEN_HEADER } from "@/server/shared/attach"
import { Effect, Layer, Option, Redacted } from "effect"
import { Base64 as Encoding } from "effect/encoding"
import { HttpEffect, HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { HttpApiError, HttpApiMiddleware } from "effect/http-api"
import { hasPtyConnectTicketURL } from "@/server/shared/pty-ticket"
import { hasPersistentPtyConnectTicketURL } from "@coderrupee/protocol/groups/persistent-pty"
import { isPairingConnectURL } from "@coderrupee/protocol/groups/health"
import { sessionCookieName, verifySession } from "@coderrupee/server/auth"
import { isPublicUIPath } from "@/server/shared/public-ui"
export {
  Authorization as ServerAuthorization,
  authorizationLayer as serverAuthorizationLayer,
} from "@coderrupee/server/middleware/authorization"

const AUTH_TOKEN_QUERY = "auth_token"
const UNAUTHORIZED = 401
const WWW_AUTHENTICATE = 'Basic realm="Secure Area"'

// Avoid HttpApiSecurity alternatives here: Effect security middleware wraps the
// full handler, so a downstream failure can make the next auth alternative run
// and remap an authorized NotFound into Unauthorized.
export class Authorization extends HttpApiMiddleware.Service<Authorization>()(
  "@coderrupee/ExperimentalHttpApiAuthorization",
  {
    error: HttpApiError.UnauthorizedNoContent,
  },
) {}

export class PtyConnectAuthorization extends HttpApiMiddleware.Service<PtyConnectAuthorization>()(
  "@coderrupee/ExperimentalHttpApiPtyConnectAuthorization",
  {
    error: HttpApiError.UnauthorizedNoContent,
  },
) {}

function emptyCredential() {
  return {
    username: "",
    password: Redacted.make(""),
  }
}

function authorizedSessionCookie(request: HttpServerRequest.HttpServerRequest, config: ServerAuth.Info) {
  const token = request.cookies[sessionCookieName(request.headers.host)]
  if (!token) return false
  // Same-site pages on other ports still send this cookie, so only same-origin requests may use it.
  const origin = request.headers.origin
  if (origin !== undefined && URL.parse(origin)?.host !== request.headers.host) return false
  return verifySession(token, config)
}

function validateCredential<A, E, R>(
  effect: Effect.Effect<A, E, R>,
  credential: ServerAuth.DecodedCredentials,
  request: HttpServerRequest.HttpServerRequest,
  config: ServerAuth.Info,
) {
  return Effect.gen(function* () {
    if (!ServerAuth.required(config)) return yield* effect
    if (!ServerAuth.authorized(credential, config) && !authorizedSessionCookie(request, config)) {
      yield* HttpEffect.appendPreResponseHandler((_request, response) =>
        Effect.succeed(HttpServerResponse.setHeader(response, "www-authenticate", WWW_AUTHENTICATE)),
      )
      return yield* new HttpApiError.Unauthorized({})
    }
    return yield* effect
  })
}

function decodeCredential(input: string) {
  return Effect.fromResult(Encoding.decodeString(input)).pipe(
    Effect.match({
      onFailure: emptyCredential,
      onSuccess: (header) => {
        const separator = header.indexOf(":")
        if (separator === -1) return emptyCredential()
        return {
          username: header.slice(0, separator),
          password: Redacted.make(header.slice(separator + 1)),
        }
      },
    }),
  )
}

function credentialFromRequest(request: HttpServerRequest.HttpServerRequest) {
  return credentialFromURL(new URL(request.url, "http://localhost"), request)
}

function credentialFromURL(url: URL, request: HttpServerRequest.HttpServerRequest) {
  const token = url.searchParams.get(AUTH_TOKEN_QUERY)
  if (token) return decodeCredential(token)
  const match = /^Basic\s+(.+)$/i.exec(request.headers.authorization ?? "")
  if (match) return decodeCredential(match[1])
  return Effect.succeed(emptyCredential())
}

function validateRawCredential<A, E, R>(
  effect: Effect.Effect<A, E, R>,
  credential: ServerAuth.DecodedCredentials,
  request: HttpServerRequest.HttpServerRequest,
  config: ServerAuth.Info,
) {
  if (!ServerAuth.required(config)) return effect
  if (!ServerAuth.authorized(credential, config) && !authorizedSessionCookie(request, config))
    return Effect.succeed(
      HttpServerResponse.empty({
        status: UNAUTHORIZED,
        headers: { "www-authenticate": WWW_AUTHENTICATE },
      }),
    )
  return effect
}

type Identity = { readonly ok: true; readonly owner: string | undefined } | { readonly ok: false }

/** Team mode resolves the owner from a per-user attach token; a presented but invalid token never downgrades to local. */
function attachIdentity(
  request: HttpServerRequest.HttpServerRequest,
  team: Team.Interface | undefined,
  required: boolean,
): Effect.Effect<Identity> {
  const token = request.headers[ATTACH_TOKEN_HEADER]
  if (!token) return Effect.succeed(required ? { ok: false } : { ok: true, owner: undefined })
  if (!team) return Effect.succeed({ ok: false })
  return team.verify(token).pipe(Effect.map((owner) => (owner ? { ok: true, owner } : { ok: false })))
}

function withOwner<A, E, R>(effect: Effect.Effect<A, E, R>, owner: string | undefined) {
  if (!owner) return effect
  return Effect.provideService(effect, Team.RequestOwner, { owner })
}

function teamOptions() {
  return Effect.gen(function* () {
    const policy = yield* Effect.serviceOption(Team.Policy)
    const team = yield* Effect.serviceOption(Team.Service)
    return {
      required: Option.isSome(policy) && policy.value.required,
      service: Option.getOrUndefined(team),
    }
  })
}

export const authorizationRouterMiddleware = HttpRouter.middleware()(
  Effect.gen(function* () {
    const config = yield* ServerAuth.Config
    const team = yield* teamOptions()
    if (!ServerAuth.required(config) && !team.required) return (effect) => effect

    return (effect) =>
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const url = new URL(request.url, "http://localhost")
        if (isPublicUIPath(request.method, url.pathname)) return yield* effect
        if (isPairingConnectURL(url)) return yield* effect
        if (hasPtyConnectTicketURL(url) || hasPersistentPtyConnectTicketURL(url)) return yield* effect
        const identity = yield* attachIdentity(request, team.service, team.required)
        if (!identity.ok)
          return HttpServerResponse.empty({
            status: UNAUTHORIZED,
            headers: { "www-authenticate": WWW_AUTHENTICATE },
          })
        return yield* credentialFromURL(url, request).pipe(
          Effect.flatMap((credential) =>
            validateRawCredential(withOwner(effect, identity.owner), credential, request, config),
          ),
        )
      })
  }),
)

export const authorizationLayer = Layer.effect(
  Authorization,
  Effect.gen(function* () {
    const config = yield* ServerAuth.Config
    const team = yield* teamOptions()
    if (!ServerAuth.required(config) && !team.required) return Authorization.of((effect) => effect)
    return Authorization.of((effect) =>
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const identity = yield* attachIdentity(request, team.service, team.required)
        if (!identity.ok) {
          yield* HttpEffect.appendPreResponseHandler((_request, response) =>
            Effect.succeed(HttpServerResponse.setHeader(response, "www-authenticate", WWW_AUTHENTICATE)),
          )
          return yield* new HttpApiError.Unauthorized({})
        }
        if (identity.owner && team.service)
          yield* team.service
            .touch({ owner: identity.owner, directory: request.headers["x-coderrupee-directory"] })
            .pipe(Effect.ignore)
        return yield* credentialFromRequest(request).pipe(
          Effect.flatMap((credential) =>
            validateCredential(withOwner(effect, identity.owner), credential, request, config),
          ),
        )
      }),
    )
  }),
)

export const ptyConnectAuthorizationLayer = Layer.effect(
  PtyConnectAuthorization,
  Effect.gen(function* () {
    const config = yield* ServerAuth.Config
    const team = yield* teamOptions()
    if (!ServerAuth.required(config) && !team.required) return PtyConnectAuthorization.of((effect) => effect)
    return PtyConnectAuthorization.of((effect) =>
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const url = new URL(request.url, "http://localhost")
        if (hasPtyConnectTicketURL(url)) return yield* effect
        const identity = yield* attachIdentity(request, team.service, team.required)
        if (!identity.ok) {
          yield* HttpEffect.appendPreResponseHandler((_request, response) =>
            Effect.succeed(HttpServerResponse.setHeader(response, "www-authenticate", WWW_AUTHENTICATE)),
          )
          return yield* new HttpApiError.Unauthorized({})
        }
        return yield* credentialFromURL(url, request).pipe(
          Effect.flatMap((credential) =>
            validateCredential(withOwner(effect, identity.owner), credential, request, config),
          ),
        )
      }),
    )
  }),
)
