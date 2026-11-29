export * as Team from "./team"

import { EventV2 } from "@coderrupee/core/event"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { Global } from "@coderrupee/core/global"
import { AbsolutePath } from "@coderrupee/core/schema"
import { Context, Effect, Layer, Schema } from "effect"
import fs from "node:fs"
import path from "node:path"

/**
 * Team state for one server process: per-user attach identity, presence, work claims and the audit trail.
 *
 * Attach tokens are minted and verified by the control plane; this module never stores one on disk. The audit
 * trail is a local JSONL file plus a best-effort D1 insert, so a control-plane outage never blocks a turn.
 */

const PRESENCE_TTL_MS = 90_000
const VERIFY_TTL_MS = 30_000
const CLAIM_TTL_MS = 4 * 60 * 60 * 1000

export type Member = {
  owner: string
  directory?: string
  sessionID?: string
  lastSeen: number
}

export type Claim = {
  path: string
  owner: string
  sessionID?: string
  eta?: string
  created: number
}

export class RequestOwner extends Context.Service<RequestOwner, { owner: string }>()("@coderrupee/TeamRequestOwner") {}
export class Policy extends Context.Service<Policy, { required: boolean }>()("@coderrupee/TeamPolicy") {}

export const policy = (required: boolean) => Layer.succeed(Policy)(Policy.of({ required }))

const MemberSchema = Schema.Struct({
  owner: Schema.String,
  directory: Schema.optional(Schema.String),
  sessionID: Schema.optional(Schema.String),
  lastSeen: Schema.Number,
})

export const PresenceEvent = EventV2.define({ type: "team.presence", schema: { users: Schema.Array(MemberSchema) } })

// Process-wide on purpose: one server owns one set of claims. `reset` exists for tests.
const presence = new Map<string, Member>()
const owners = new Map<string, string>()
const claims = new Map<string, Claim>()
const verified = new Map<string, { owner: string; expires: number }>()
const published = new Map<string, string>()

export function reset() {
  presence.clear()
  owners.clear()
  claims.clear()
  verified.clear()
  published.clear()
}

export interface Interface {
  readonly verify: (token: string | undefined) => Effect.Effect<string | undefined>
  readonly touch: (input: { owner: string; directory?: string; sessionID?: string }) => Effect.Effect<void>
  readonly presence: () => Effect.Effect<Member[]>
  readonly bind: (input: { sessionID: string; owner: string }) => Effect.Effect<void>
  readonly ownerFor: (sessionID: string) => Effect.Effect<string | undefined>
  readonly audit: (input: {
    sessionID: string
    owner: string
    kind: string
    detail?: string
    project?: string
  }) => Effect.Effect<void>
  readonly claim: (input: {
    path: string
    owner: string
    sessionID?: string
    eta?: string
  }) => Effect.Effect<{ claim: Claim; conflict?: Claim }>
  readonly release: (input: { path: string; owner: string }) => Effect.Effect<boolean>
  readonly claims: () => Effect.Effect<Claim[]>
  readonly conflict: (input: { path: string; sessionID: string }) => Effect.Effect<Claim | undefined>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/Team") {}

const apiUrl = () => process.env.CODERRUPEE_API_URL ?? "https://coderrupee.opraiz.com"
const serviceToken = () => process.env.CODERRUPEE_SERVICE_TOKEN

/** Audit from code that has no Team service in scope, such as the tool wrapper. Unknown sessions stay silent. */
export function auditTool(sessionID: string, tool: string) {
  const owner = owners.get(sessionID)
  if (!owner) return
  writeAudit({ sessionID, owner, kind: "tool", detail: tool })
}

function writeAudit(entry: { sessionID: string; owner: string; kind: string; detail?: string; project?: string }) {
  const time = Date.now()
  fs.appendFileSync(
    path.join(Global.Path.log, "team-audit.jsonl"),
    JSON.stringify({ time: new Date(time).toISOString(), ...entry }) + "\n",
  )

  const token = serviceToken()
  if (!token) return
  void fetch(`${apiUrl()}/api/audit`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ rows: [{ ...entry, time }] }),
    signal: AbortSignal.timeout(5000),
  }).catch(() => {})
}

function prune(now: number) {
  for (const [owner, member] of presence) {
    if (now - member.lastSeen > PRESENCE_TTL_MS) presence.delete(owner)
  }
  for (const [claimPath, claim] of claims) {
    if (now - claim.created > CLAIM_TTL_MS) claims.delete(claimPath)
  }
}

function online() {
  return [...presence.values()].sort((a, b) => a.owner.localeCompare(b.owner))
}

/** The session's driver, bound when it prompted through a team server. */
export function ownerForSession(sessionID: string) {
  return owners.get(sessionID)
}

/** A claim owned by someone else that covers `file`, if any. */
export function conflictFor(sessionID: string, file: string) {
  const owner = owners.get(sessionID)
  if (!owner) return
  prune(Date.now())
  return [...claims.values()].find((claim) => claim.owner !== owner && covers(claim.path, file))
}

export function claimFor(input: { path: string; owner: string; sessionID?: string; eta?: string }) {
  prune(Date.now())
  const blocking = [...claims.values()].find(
    (claim) => claim.owner !== input.owner && (claim.path === input.path || covers(claim.path, input.path)),
  )
  if (blocking) return { claim: blocking, conflict: blocking }
  const next: Claim = {
    path: input.path,
    owner: input.owner,
    sessionID: input.sessionID,
    eta: input.eta,
    created: Date.now(),
  }
  claims.set(input.path, next)
  return { claim: next }
}

export function releaseFor(input: { path: string; owner: string }) {
  const existing = claims.get(input.path)
  if (!existing || existing.owner !== input.owner) return false
  claims.delete(input.path)
  return true
}

/** A claim on a directory covers every file under it; a claim on a file covers only that file. */
export function covers(claimPath: string, file: string) {
  const base = claimPath.replace(/[\\/]+$/, "")
  return file === base || file.startsWith(`${base}/`) || file.startsWith(`${base}\\`)
}

export function claimWarning(claim: Claim) {
  const eta = claim.eta ? ` (ETA ${claim.eta})` : ""
  return `\n\nWork claim: ${claim.owner} is editing ${claim.path}${eta}. Coordinate before changing it.`
}

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const events = yield* EventV2.Service

    const verify = Effect.fn("Team.verify")(function* (token: string | undefined) {
      if (!token?.startsWith("cra_")) return
      const hit = verified.get(token)
      if (hit && hit.expires > Date.now()) return hit.owner

      const response = yield* Effect.tryPromise(() =>
        fetch(`${apiUrl()}/api/attach/verify`, {
          headers: { authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(5000),
        }),
      ).pipe(Effect.catch(() => Effect.succeed(undefined)))
      if (!response?.ok) return

      const body = yield* Effect.tryPromise(() => response.json() as Promise<{ owner?: string }>).pipe(
        Effect.catch(() => Effect.succeed(undefined)),
      )
      if (!body?.owner) return

      verified.set(token, { owner: body.owner, expires: Date.now() + VERIFY_TTL_MS })
      return body.owner
    })

    const publish = Effect.fnUntraced(function* (directory: string) {
      const users = online().filter((member) => member.directory === directory)
      const signature = JSON.stringify(users)
      if (published.get(directory) === signature) return
      published.set(directory, signature)
      yield* events
        .publish(PresenceEvent, { users }, { location: { directory: AbsolutePath.make(directory) } })
        .pipe(Effect.ignore)
    })

    const touch = Effect.fn("Team.touch")(function* (input: { owner: string; directory?: string; sessionID?: string }) {
      prune(Date.now())
      presence.set(input.owner, {
        owner: input.owner,
        directory: input.directory,
        sessionID: input.sessionID,
        lastSeen: Date.now(),
      })
      if (input.sessionID) owners.set(input.sessionID, input.owner)
      if (input.directory) yield* publish(input.directory)
    })

    const listPresence = Effect.fn("Team.presence")(function* () {
      prune(Date.now())
      return online()
    })

    const bind = Effect.fn("Team.bind")(function* (input: { sessionID: string; owner: string }) {
      owners.set(input.sessionID, input.owner)
    })

    const ownerFor = Effect.fn("Team.ownerFor")(function* (sessionID: string) {
      return owners.get(sessionID)
    })

    const audit = Effect.fn("Team.audit")(function* (input: {
      sessionID: string
      owner: string
      kind: string
      detail?: string
      project?: string
    }) {
      yield* Effect.sync(() => writeAudit(input)).pipe(
        Effect.catchCause((cause) => Effect.logWarning("team audit failed", { cause })),
      )
    })

    const claim = Effect.fn("Team.claim")(function* (input: {
      path: string
      owner: string
      sessionID?: string
      eta?: string
    }) {
      return claimFor(input)
    })

    const release = Effect.fn("Team.release")(function* (input: { path: string; owner: string }) {
      return releaseFor(input)
    })

    const listClaims = Effect.fn("Team.claims")(function* () {
      prune(Date.now())
      return [...claims.values()].sort((a, b) => a.path.localeCompare(b.path))
    })

    const conflict = Effect.fn("Team.conflict")(function* (input: { path: string; sessionID: string }) {
      return conflictFor(input.sessionID, input.path)
    })

    return Service.of({
      verify,
      touch,
      presence: listPresence,
      bind,
      ownerFor,
      audit,
      claim,
      release,
      claims: listClaims,
      conflict,
    })
  }),
)

export const node = LayerNode.make({ service: Service, layer, deps: [EventV2.node] })
