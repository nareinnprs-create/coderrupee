// Per-domain web credentials, stored encrypted in the OS keyring via the
// Keyring service (same DPAPI / security / secret-tool backends as provider
// credentials). Keyring handles all encryption; this module only owns the
// account naming (`web:<domain>`) and domain normalisation, so that
// `Store.example.com`, `HTTPS://WWW.Example.com/` and `example.com:443`
// address the same credential.

import { Effect } from "effect"
import { Keyring } from "./auth/keyring"

export interface WebCredential {
  username?: string | undefined
  password?: string | undefined
  token?: string | undefined
}

const ACCOUNT_PREFIX = "web:"

export function accountFor(domain: string): string {
  return ACCOUNT_PREFIX + normalizeDomain(domain)
}

// Lowercase host; strip scheme, credentials, path, default ports, a trailing
// dot and a leading "www.". A non-default port is kept because it selects a
// different site. Throws on input that is not a host or URL (URL parse error).
export function normalizeDomain(input: string): string {
  const trimmed = input.trim()
  const url = new URL(trimmed.includes("://") ? trimmed : `https://${trimmed}`)
  const defaultPort = url.protocol === "http:" ? "80" : "443"
  const port = url.port && url.port !== defaultPort ? `:${url.port}` : ""
  return url.hostname.replace(/\.+$/, "").replace(/^www\./, "") + port
}

export const store = Effect.fn("Credentials.store")(function* (domain: string, credential: WebCredential) {
  const keyring = yield* Keyring.Service
  yield* keyring.set(accountFor(domain), JSON.stringify(credential))
})

/** Returns the stored credential for the domain, or undefined when none exists. */
export const retrieve = Effect.fn("Credentials.retrieve")(function* (domain: string) {
  const keyring = yield* Keyring.Service
  const raw = yield* keyring.get(accountFor(domain))
  if (raw === undefined) return undefined
  return JSON.parse(raw) as WebCredential
})

export const remove = Effect.fn("Credentials.remove")(function* (domain: string) {
  const keyring = yield* Keyring.Service
  yield* keyring.delete(accountFor(domain))
})

export * as Credentials from "./credentials"
