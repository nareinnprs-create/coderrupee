import { Team } from "@/server/team"
import { Effect, Option } from "effect"
import { HttpApiBuilder, HttpApiError } from "effect/http-api"
import { TeamApi } from "../groups/team"
import { ClaimInput, ReleaseInput } from "../groups/team"

export const teamHandlers = HttpApiBuilder.group(TeamApi, "team", (handlers) =>
  Effect.gen(function* () {
    const team = yield* Team.Service

    const actor = Effect.fnUntraced(function* (fallback?: string) {
      const identity = yield* Effect.serviceOption(Team.RequestOwner)
      return Option.isSome(identity) ? identity.value.owner : fallback
    })

    const presence = Effect.fn("TeamHttpApi.presence")(function* () {
      return { users: yield* team.presence() }
    })

    const claims = Effect.fn("TeamHttpApi.claims")(function* () {
      return { claims: yield* team.claims() }
    })

    const claim = Effect.fn("TeamHttpApi.claim")(function* (ctx: { payload: typeof ClaimInput.Type }) {
      const owner = yield* actor(ctx.payload.owner)
      if (!owner) return yield* new HttpApiError.BadRequest({})
      return yield* team.claim({
        path: ctx.payload.path,
        owner,
        sessionID: ctx.payload.sessionID,
        eta: ctx.payload.eta,
      })
    })

    const release = Effect.fn("TeamHttpApi.release")(function* (ctx: { payload: typeof ReleaseInput.Type }) {
      const owner = yield* actor(ctx.payload.owner)
      if (!owner) return { released: false }
      return { released: yield* team.release({ path: ctx.payload.path, owner }) }
    })

    return handlers.handle("presence", presence).handle("claims", claims).handle("claim", claim).handle("release", release)
  }),
)
