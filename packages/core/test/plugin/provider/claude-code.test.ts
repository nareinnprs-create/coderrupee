import { Effect } from "effect"
import { AISDK } from "@coderrupee/core/aisdk"
import { Catalog } from "@coderrupee/core/catalog"
import { PluginV2 } from "@coderrupee/core/plugin"
import { PluginHost } from "@coderrupee/core/plugin/host"
import { ClaudeCodePlugin } from "@coderrupee/core/plugin/provider/claude-code"
import { ProviderV2 } from "@coderrupee/core/provider"
import { testEffect } from "../../lib/effect"
import { PluginTestLayer } from "../fixture"
import { describe, expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { CatalogDraft } from "@coderrupee/plugin/v2/effect/catalog"
import { ID, OAUTH_BETA, oauthFetch, readCredentials, SOURCE_ID, transformCatalog } from "../../../src/plugin/provider/claude-code"

async function home(files: Record<string, string>) {
  const dir = await mkdtemp(join(tmpdir(), "claude-code-test-"))
  await Bun.write(join(dir, ".claude", ".credentials.json"), files.credentials ?? "")
  return { dir, cleanup: () => rm(dir, { recursive: true, force: true }) }
}

function draft(seed?: { providerID: string; models: string[] }) {
  const providers = new Map<string, { provider: any; models: Map<string, any> }>()
  if (seed) {
    providers.set(seed.providerID, {
      provider: {
        id: seed.providerID,
        name: "Anthropic",
        api: { type: "aisdk", package: "@ai-sdk/anthropic" },
        request: { headers: {}, body: {} },
      },
      models: new Map(
        seed.models.map((id) => [
          id,
          { id, providerID: seed.providerID, name: id, api: { id }, capabilities: { tools: true }, limit: {}, cost: {} },
        ]),
      ),
    })
  }
  return {
    provider: {
      list: () => [...providers.values()],
      get: (id: string) => providers.get(id),
      update: (id: string, fn: (provider: any) => void) => {
        let record = providers.get(id)
        if (!record) {
          record = {
            provider: { id, name: id, api: { type: "aisdk", package: "" }, request: { headers: {}, body: {} } },
            models: new Map(),
          }
          providers.set(id, record)
        }
        fn(record.provider)
      },
      remove: (id: string) => void providers.delete(id),
    },
    model: {
      get: (providerID: string, modelID: string) => providers.get(providerID)?.models.get(modelID),
      update: (providerID: string, modelID: string, fn: (model: any) => void) => {
        let record = providers.get(providerID)
        if (!record) {
          record = {
            provider: { id: providerID, name: providerID, api: { type: "aisdk", package: "" }, request: { headers: {}, body: {} } },
            models: new Map(),
          }
          providers.set(providerID, record)
        }
        let model = record.models.get(modelID)
        if (!model) {
          model = { id: modelID, providerID }
          record.models.set(modelID, model)
        }
        fn(model)
        model.id = modelID
        model.providerID = providerID
      },
      remove: () => {},
      default: { get: () => undefined, set: () => {} },
    },
  } as unknown as CatalogDraft
}

describe("readCredentials", () => {
  test("prefers the CLAUDE_CODE_OAUTH_TOKEN environment variable", async () => {
    expect(await readCredentials({ env: { CLAUDE_CODE_OAUTH_TOKEN: " env-token " } })).toEqual({
      accessToken: "env-token",
    })
  })

  test("reads the token Claude Code stores after login", async () => {
    const { dir, cleanup } = await home({
      credentials: JSON.stringify({ claudeAiOauth: { accessToken: "stored", expiresAt: Date.now() + 60_000 } }),
    })
    try {
      expect(await readCredentials({ env: {}, home: dir })).toEqual({ accessToken: "stored" })
    } finally {
      await cleanup()
    }
  })

  test("ignores an expired, malformed, or missing store", async () => {
    const expired = await home({
      credentials: JSON.stringify({ claudeAiOauth: { accessToken: "old", expiresAt: 1 } }),
    })
    const malformed = await home({ credentials: "{not json" })
    const missing = await mkdtemp(join(tmpdir(), "claude-code-test-"))
    try {
      expect(await readCredentials({ env: {}, home: expired.dir })).toBeUndefined()
      expect(await readCredentials({ env: {}, home: malformed.dir })).toBeUndefined()
      expect(await readCredentials({ env: {}, home: missing })).toBeUndefined()
    } finally {
      await expired.cleanup()
      await malformed.cleanup()
      await rm(missing, { recursive: true, force: true })
    }
  })
})

describe("oauthFetch", () => {
  test("moves the key to a bearer credential and requests the oauth beta", async () => {
    let seen: Headers | undefined
    const inner = (async (_input: unknown, init?: RequestInit) => {
      seen = new Headers(init?.headers)
      return new Response("ok")
    }) as unknown as typeof fetch

    await oauthFetch("token", inner)("https://api.anthropic.com/v1/messages", {
      headers: { "x-api-key": "token", "content-type": "application/json" },
    })

    expect(seen?.get("x-api-key")).toBeNull()
    expect(seen?.get("authorization")).toBe("Bearer token")
    expect(seen?.get("anthropic-beta")).toBe(OAUTH_BETA)
    expect(seen?.get("content-type")).toBe("application/json")
  })
})

describe("transformCatalog", () => {
  test("adds a Claude Code provider that mirrors the Anthropic model list", () => {
    const evt = draft({ providerID: SOURCE_ID, models: ["claude-sonnet-4-5", "claude-opus-4-1"] })
    transformCatalog(evt)

    const provider = evt.provider.get(ID)!
    expect(provider.provider.name).toBe("Claude Code")
    expect(provider.provider.integrationID).toBeUndefined()
    expect(provider.provider.api).toEqual({ type: "aisdk", package: "@ai-sdk/anthropic" })
    expect(provider.provider.request.headers["anthropic-beta"]).toBe(OAUTH_BETA)
    expect([...provider.models.keys()]).toEqual(["claude-sonnet-4-5", "claude-opus-4-1"])
    expect(provider.models.get("claude-sonnet-4-5")?.providerID).toBe(ID)
  })

  test("still registers the provider when Anthropic is not in the catalog", () => {
    const evt = draft()
    transformCatalog(evt)
    expect(evt.provider.get(ID)?.provider.name).toBe("Claude Code")
    expect(evt.provider.get(ID)?.models.size).toBe(0)
  })
})

describe("ClaudeCodePlugin", () => {
  const it = testEffect(PluginTestLayer)
  const addPlugin = Effect.fn(function* () {
    const plugin = yield* PluginV2.Service
    const host = yield* PluginHost.make(plugin)
    yield* ClaudeCodePlugin.effect(host)
  })

  const withToken = (token: string | undefined) =>
    Effect.gen(function* () {
      const previous = process.env.CLAUDE_CODE_OAUTH_TOKEN
      if (token === undefined) delete process.env.CLAUDE_CODE_OAUTH_TOKEN
      else process.env.CLAUDE_CODE_OAUTH_TOKEN = token
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          if (previous === undefined) delete process.env.CLAUDE_CODE_OAUTH_TOKEN
          else process.env.CLAUDE_CODE_OAUTH_TOKEN = previous
        }),
      )
      yield* addPlugin()
    })

  it.effect("lists the provider when a Claude Code login is available", () =>
    Effect.gen(function* () {
      const catalog = yield* Catalog.Service
      yield* withToken("token")
      const provider = yield* catalog.provider.get(ProviderV2.ID.make("claude-code"))
      expect(provider?.name).toBe("Claude Code")
      expect(provider?.api).toEqual({ type: "aisdk", package: "@ai-sdk/anthropic" })
      expect(provider?.request.headers["anthropic-beta"]).toBe(OAUTH_BETA)
    }),
  )

  it.effect("stays absent without a login", () =>
    Effect.gen(function* () {
      const catalog = yield* Catalog.Service
      yield* withToken(undefined)
      expect(yield* catalog.provider.get(ProviderV2.ID.make("claude-code"))).toBeUndefined()
    }),
  )
})
