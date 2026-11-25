import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiError, HttpApiGroup, OpenApi } from "effect/http-api"
import { described } from "./metadata"
import { Authorization } from "../middleware/authorization"

const root = "/team"

export const Member = Schema.Struct({
  owner: Schema.String,
  directory: Schema.optional(Schema.String),
  sessionID: Schema.optional(Schema.String),
  lastSeen: Schema.Number,
})

export const Claim = Schema.Struct({
  path: Schema.String,
  owner: Schema.String,
  sessionID: Schema.optional(Schema.String),
  eta: Schema.optional(Schema.String),
  created: Schema.Number,
})

export const ClaimInput = Schema.Struct({
  path: Schema.String,
  eta: Schema.optional(Schema.String),
  sessionID: Schema.optional(Schema.String),
  owner: Schema.optional(Schema.String),
})

export const ReleaseInput = Schema.Struct({
  path: Schema.String,
  owner: Schema.optional(Schema.String),
})

export const PresenceResponse = Schema.Struct({ users: Schema.Array(Member) })
export const ClaimsResponse = Schema.Struct({ claims: Schema.Array(Claim) })
export const ClaimResponse = Schema.Struct({ claim: Claim, conflict: Schema.optional(Claim) })
export const ReleaseResponse = Schema.Struct({ released: Schema.Boolean })

export const TeamPaths = {
  presence: `${root}/presence`,
  claims: `${root}/claims`,
  release: `${root}/claims/release`,
} as const

export const TeamApi = HttpApi.make("team").add(
  HttpApiGroup.make("team")
    .add(
      HttpApiEndpoint.get("presence", TeamPaths.presence, {
        success: described(PresenceResponse, "Online users"),
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "team.presence",
          summary: "Who is online",
          description: "Users seen on this server in the last 90 seconds.",
        }),
      ),
      HttpApiEndpoint.get("claims", TeamPaths.claims, {
        success: described(ClaimsResponse, "Active work claims"),
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "team.claims",
          summary: "List work claims",
          description: "Paths another session claimed before editing.",
        }),
      ),
      HttpApiEndpoint.post("claim", TeamPaths.claims, {
        payload: ClaimInput,
        success: described(ClaimResponse, "The claim, or the conflicting claim"),
        error: HttpApiError.BadRequest,
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "team.claim",
          summary: "Claim a path",
          description: "Reserve a path so another session is warned before touching it.",
        }),
      ),
      HttpApiEndpoint.post("release", TeamPaths.release, {
        payload: ReleaseInput,
        success: described(ReleaseResponse, "Whether the caller owned and released the claim"),
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "team.release",
          summary: "Release a path",
          description: "Release a claim owned by the caller.",
        }),
      ),
    )
    .middleware(Authorization)
    .annotateMerge(OpenApi.annotations({ title: "team", description: "Team presence and work claims." })),
)
