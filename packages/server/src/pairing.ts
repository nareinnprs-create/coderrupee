export * as ServerPairing from "./pairing"

import { Cache, Context, Duration, Effect, Layer } from "effect"
import { makeGlobalNode } from "@coderrupee/core/effect/app-node"
import { randomBytes } from "node:crypto"

const TTL = Duration.minutes(5)
const CAPACITY = 1_000

export interface Interface {
  readonly issue: () => Effect.Effect<{ readonly code: string; readonly expires_in: number }>
  readonly consume: (code: string) => Effect.Effect<boolean>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/ServerPairing") {}

// Codes are inserted via Cache.set and removed via invalidateWhen, so the lookup never runs.
const noLookup = () => Effect.die(new Error("ServerPairing cache must be used via set/invalidateWhen, never get"))

// Visible for tests so the TTL can be shortened. Production uses `layer` with the default TTL.
export const make = (ttl: Duration.Input = TTL) =>
  Effect.gen(function* () {
    const cache = yield* Cache.make<string, true>({ capacity: CAPACITY, lookup: noLookup, timeToLive: ttl })
    const expiresIn = Math.max(1, Math.round(Duration.toSeconds(Duration.fromInputUnsafe(ttl))))
    return Service.of({
      issue: Effect.fn("ServerPairing.issue")(function* () {
        const code = randomBytes(16).toString("base64url")
        yield* Cache.set(cache, code, true)
        return { code, expires_in: expiresIn }
      }),
      consume: Effect.fn("ServerPairing.consume")(function* (code) {
        return yield* Cache.invalidateWhen(cache, code, () => true)
      }),
    })
  })

export const layer = Layer.effect(Service, make())

export const node = makeGlobalNode({ service: Service, layer, deps: [] })
