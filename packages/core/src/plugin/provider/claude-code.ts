import { Effect } from "effect"
import { readFile } from "node:fs/promises"
import { homedir } from "node:os"
import { join } from "node:path"
import type { CatalogDraft } from "@coderrupee/plugin/v2/effect/catalog"
import type { ProviderV2 } from "../../provider"
import type { Plugin } from "../internal"

/** Reuses a Claude Code subscription login as an Anthropic-compatible provider; no API key needed. */
// Branded ids are declared as literals: importing the provider service here would close a module cycle.
export const ID = "claude-code" as ProviderV2.ID
export const SOURCE_ID = "anthropic" as ProviderV2.ID
export const OAUTH_BETA = "oauth-2025-04-20"

type Credentials = { accessToken: string }

type CredentialInput = { env?: Record<string, string | undefined>; home?: string; now?: number }

// Claude Code accepts an OAuth token from `CLAUDE_CODE_OAUTH_TOKEN`, or stores one after `claude login`.
export async function readCredentials(input: CredentialInput = {}): Promise<Credentials | undefined> {
  const token = input.env?.CLAUDE_CODE_OAUTH_TOKEN ?? process.env.CLAUDE_CODE_OAUTH_TOKEN
  if (token?.trim()) return { accessToken: token.trim() }

  const file = join(input.home ?? homedir(), ".claude", ".credentials.json")
  // `node:fs` rather than `Bun.file`: the desktop sidecar runs on Node, where `Bun` does not exist.
  const raw = await readFile(file, "utf8").catch(() => undefined)
  if (!raw) return

  const parsed = (() => {
    try {
      return JSON.parse(raw) as { claudeAiOauth?: { accessToken?: unknown; expiresAt?: unknown } }
    } catch {
      return undefined
    }
  })()
  const oauth = parsed?.claudeAiOauth
  if (!oauth || typeof oauth.accessToken !== "string" || !oauth.accessToken) return
  // A stored token that already expired cannot be refreshed here; the user re-runs `claude login`.
  if (typeof oauth.expiresAt === "number" && oauth.expiresAt <= (input.now ?? Date.now())) return
  return { accessToken: oauth.accessToken }
}

// The AI SDK sends the key as `x-api-key`; OAuth tokens must travel as a bearer credential.
export function oauthFetch(token: string, inner: typeof fetch = fetch): typeof fetch {
  return ((input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
    const headers = new Headers(init?.headers)
    headers.delete("x-api-key")
    headers.set("authorization", `Bearer ${token}`)
    headers.set("anthropic-beta", OAUTH_BETA)
    return inner(input, { ...init, headers })
  }) as typeof fetch
}

// Claude Code bills the same models the Anthropic provider lists, so mirror its catalog under this provider.
export function transformCatalog(evt: CatalogDraft) {
  const source = evt.provider.get(SOURCE_ID)
  evt.provider.update(ID, (provider) => {
    provider.name = "Claude Code"
    // No integration: the token never enters the catalog, and `available` keeps the provider listed.
    provider.integrationID = undefined
    provider.api = { type: "aisdk", package: "@ai-sdk/anthropic" }
    provider.request.headers["anthropic-beta"] = OAUTH_BETA
  })
  if (!source) return
  for (const [modelID, model] of source.models) {
    evt.model.update(ID, modelID, (target) => {
      Object.assign(target, structuredClone(model))
    })
  }
}

// `define` only returns its argument; spelling the object out keeps this module out of the registry cycle.
export const ClaudeCodePlugin: Plugin = {
  id: "claude-code",
  effect: Effect.fn(function* (ctx) {
    const credentials = yield* Effect.promise(() => readCredentials())
    if (!credentials) return

    yield* ctx.catalog.transform(
      Effect.fn(function* (evt) {
        transformCatalog(evt)
      }),
    )
    yield* ctx.aisdk.sdk(
      Effect.fn(function* (evt) {
        if (evt.package !== "@ai-sdk/anthropic") return
        const mod = yield* Effect.promise(() => import("@ai-sdk/anthropic"))
        evt.sdk = mod.createAnthropic({
          apiKey: credentials.accessToken,
          headers: { "anthropic-beta": OAUTH_BETA },
          fetch: oauthFetch(credentials.accessToken),
        })
      }),
    )
  }),
}
