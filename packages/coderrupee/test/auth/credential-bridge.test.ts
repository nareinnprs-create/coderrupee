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
})
