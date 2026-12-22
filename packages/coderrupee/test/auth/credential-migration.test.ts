import { describe, expect } from "bun:test"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { Credential } from "@coderrupee/core/credential"
import { Integration } from "@coderrupee/core/integration"
import { Effect, Layer } from "effect"
import { Auth } from "../../src/auth"
import { Keyring } from "../../src/auth/keyring"
import { it } from "../lib/effect"

// Hermetic: force plaintext fallback so tests never touch a real OS keyring.
const unavailableKeyring = Layer.mock(Keyring.Service)({
  backend: () => "none",
  isAvailable: () => Effect.succeed(false),
})

describe("credential migration", () => {
  it.effect("migrates legacy auth entries into the core credential store on first read", () =>
    Effect.acquireUseRelease(
      Effect.sync(() => {
        const previous = process.env.CODERRUPEE_AUTH_CONTENT
        process.env.CODERRUPEE_AUTH_CONTENT = JSON.stringify({
          anthropic: { type: "api", key: "legacy-key" },
          google: { type: "oauth", access: "access", refresh: "refresh", expires: 99, accountId: "acct" },
          "https://example.com": { type: "wellknown", key: "TOKEN", token: "t" },
        })
        return previous
      }),
      () =>
        Effect.gen(function* () {
          const fresh = LayerNode.compile(LayerNode.group([Auth.node, Credential.node]), [
            [Keyring.node, unavailableKeyring],
          ])
          yield* Effect.gen(function* () {
            const credentials = yield* Credential.Service
            const auth = yield* Auth.Service
            yield* auth.all()
            expect(yield* credentials.list(Integration.ID.make("anthropic"))).toEqual([
              expect.objectContaining({ value: { type: "key", key: "legacy-key" } }),
            ])
            expect(yield* credentials.list(Integration.ID.make("google"))).toEqual([
              expect.objectContaining({
                value: {
                  type: "oauth",
                  methodID: "oauth",
                  access: "access",
                  refresh: "refresh",
                  expires: 99,
                  metadata: { accountId: "acct" },
                },
              }),
            ])
            expect(yield* credentials.list(Integration.ID.make("https://example.com"))).toEqual([])
            expect(yield* auth.get("anthropic")).toEqual({ type: "api", key: "legacy-key" })
          }).pipe(Effect.provide(fresh))
        }),
      (previous) =>
        Effect.sync(() => {
          if (previous === undefined) delete process.env.CODERRUPEE_AUTH_CONTENT
          else process.env.CODERRUPEE_AUTH_CONTENT = previous
        }),
    ),
  )
})
