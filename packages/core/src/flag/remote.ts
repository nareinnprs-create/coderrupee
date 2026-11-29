export * as FlagRemote from "./remote"

import { Effect } from "effect"
import { Config } from "../config"

export type Values = Record<string, boolean>
export type Resolver = (name: string) => boolean

/** Unknown or unreachable flags are off: a feature never turns on by accident. */
export function resolve(input: { remote?: Values; local?: Values }): Resolver {
  const merged = { ...input.remote, ...input.local }
  return (name) => merged[name] ?? false
}

let pending: Promise<Values> | undefined

/** Reads the remote flags once per session; later calls reuse the same result. */
export function remote(): Promise<Values> {
  pending ??= fetchRemote()
  return pending
}

async function fetchRemote(): Promise<Values> {
  const base = process.env.CODERRUPEE_API_URL ?? "https://coderrupee.opraiz.com"
  const response = await fetch(`${base}/api/flags`, { signal: AbortSignal.timeout(2000) }).catch(() => undefined)
  if (!response?.ok) return {}
  const body = (await response.json().catch(() => ({}))) as { flags?: Record<string, unknown> }
  return Object.fromEntries(
    Object.entries(body.flags ?? {}).filter((entry): entry is [string, boolean] => typeof entry[1] === "boolean"),
  )
}

/** Resolves flags from the location config over the remote values, with `experimental.flags` winning. */
export const load = Effect.fn("Flag.load")(function* () {
  const config = yield* Config.Service
  const entries = yield* config.entries()
  return resolve({
    remote: yield* Effect.promise(remote),
    local: Config.latest(entries, "experimental")?.flags ?? {},
  })
})
