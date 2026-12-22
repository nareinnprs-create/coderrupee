import { describe, expect } from "bun:test"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { Credential } from "@coderrupee/core/credential"
import { EventV2 } from "@coderrupee/core/event"
import { FSUtil } from "@coderrupee/core/fs-util"
import { Integration } from "@coderrupee/core/integration"
import { ModelsDev } from "@coderrupee/core/models-dev"
import { ProviderV2 } from "@coderrupee/core/provider"
import { Effect, Layer } from "effect"
import { Auth } from "../../src/auth"
import { Keyring } from "../../src/auth/keyring"
import { Config } from "../../src/config/config"
import { RuntimeFlags } from "../../src/effect/runtime-flags"
import { Env } from "../../src/env"
import { Plugin } from "../../src/plugin"
import { Provider } from "../../src/provider/provider"
import { testEffect } from "../lib/effect"

// Hermetic: force plaintext fallback so tests never touch a real OS keyring.
const unavailableKeyring = Layer.mock(Keyring.Service)({
  backend: () => "none",
  isAvailable: () => Effect.succeed(false),
})

const layer = LayerNode.compile(
  LayerNode.group([
    Provider.node,
    Integration.node,
    Credential.node,
    EventV2.node,
    Auth.node,
    Env.node,
    Config.node,
    Plugin.node,
    ModelsDev.node,
    FSUtil.node,
    RuntimeFlags.node,
  ]),
  [
    [Keyring.node, unavailableKeyring],
    [RuntimeFlags.node, RuntimeFlags.layer({})],
  ],
)
const it = testEffect(layer)

describe("credential bridge", () => {
  it.instance(
    "v1 provider service sees credentials connected through the core integration service",
    () =>
      Effect.gen(function* () {
        const integrations = yield* Integration.Service
        const auth = yield* Auth.Service
        const providers = yield* Provider.Service
        const integrationID = Integration.ID.make("anthropic")

        yield* integrations.transform((editor) =>
          editor.method.update({ integrationID, method: { type: "key" } }),
        )
        yield* integrations.connection.key({ integrationID, key: "core-api-key" })

        expect(yield* auth.get("anthropic")).toEqual({ type: "api", key: "core-api-key" })
        const list = yield* providers.list()
        expect(list[ProviderV2.ID.anthropic]).toMatchObject({ source: "api", key: "core-api-key" })
      }),
    60000,
  )

  it.instance(
    "keeps multiple key accounts and switches/removes them without losing the others",
    () =>
      Effect.gen(function* () {
        const integrations = yield* Integration.Service
        const credentials = yield* Credential.Service
        const auth = yield* Auth.Service
        const integrationID = Integration.ID.make("cloudflare-2")

        yield* integrations.transform((editor) =>
          editor.method.update({ integrationID, method: { type: "key" } }),
        )
        yield* integrations.connection.key({ integrationID, key: "one", label: "one" })
        yield* integrations.connection.key({ integrationID, key: "two", label: "two" })

        const listed = yield* credentials.list(integrationID)
        expect(listed.map((item) => [item.label, item.active])).toEqual([
          ["two", true],
          ["one", false],
        ])
        expect(yield* auth.get("cloudflare-2")).toEqual({ type: "api", key: "two" })

        yield* credentials.activate(listed[1]!.id)
        expect(yield* auth.get("cloudflare-2")).toEqual({ type: "api", key: "one" })
        const active = yield* integrations.connection.active(integrationID)
        expect(active?.type === "credential" ? active.id : undefined).toBe(listed[1]!.id)

        yield* integrations.connection.remove(listed[1]!.id)
        expect(yield* auth.get("cloudflare-2")).toEqual({ type: "api", key: "two" })
        expect((yield* credentials.list(integrationID)).map((item) => item.label)).toEqual(["two"])
      }),
    60000,
  )

  it.instance(
    "removing the last core credential also clears the legacy auth entry",
    () =>
      Effect.gen(function* () {
        const auth = yield* Auth.Service
        const credentials = yield* Credential.Service
        const integrationID = Integration.ID.make("anthropic")
        yield* auth.set("anthropic", { type: "api", key: "legacy-key" })
        const listed = yield* credentials.list(integrationID)
        expect(listed).toHaveLength(1)
        yield* credentials.remove(listed[0]!.id)
        expect(yield* auth.get("anthropic")).toBeUndefined()
        expect(yield* credentials.list(integrationID)).toEqual([])
      }),
    60000,
  )

  it.instance(
    "migrates legacy auth entries before a direct v2 credential read",
    () =>
      Effect.acquireUseRelease(
        Effect.sync(() => {
          const previous = process.env.CODERRUPEE_AUTH_CONTENT
          process.env.CODERRUPEE_AUTH_CONTENT = JSON.stringify({
            openai: { type: "oauth", access: "legacy-access", refresh: "legacy-refresh", expires: 99 },
          })
          return previous
        }),
        () =>
          Effect.gen(function* () {
            const credentials = yield* Credential.Service
            const listed = yield* credentials.list(Integration.ID.make("openai"))
            expect(listed).toHaveLength(1)
            expect(listed[0]?.value).toMatchObject({
              type: "oauth",
              methodID: "chatgpt-browser",
              access: "legacy-access",
              refresh: "legacy-refresh",
            })
          }),
        (previous) =>
          Effect.sync(() => {
            if (previous === undefined) delete process.env.CODERRUPEE_AUTH_CONTENT
            else process.env.CODERRUPEE_AUTH_CONTENT = previous
          }),
      ),
    60000,
  )
})
