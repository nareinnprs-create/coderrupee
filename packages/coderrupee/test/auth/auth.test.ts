import { describe, expect } from "bun:test"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { Credential } from "@coderrupee/core/credential"
import { Integration } from "@coderrupee/core/integration"
import { Effect, Layer } from "effect"
import { Auth } from "../../src/auth"
import { Keyring } from "../../src/auth/keyring"
import { testEffect } from "../lib/effect"

// Hermetic: force the plaintext fallback so these tests never touch a real OS
// keyring (they exercise key normalization, not storage selection).
const unavailableKeyring = Layer.mock(Keyring.Service)({
  backend: () => "none",
  isAvailable: () => Effect.succeed(false),
})

const it = testEffect(
  LayerNode.compile(LayerNode.group([Auth.node, Credential.node]), [[Keyring.node, unavailableKeyring]]),
)

describe("Auth", () => {
  it.instance("set normalizes trailing slashes in keys", () =>
    Effect.gen(function* () {
      const auth = yield* Auth.Service
      yield* auth.set("https://example.com/", {
        type: "wellknown",
        key: "TOKEN",
        token: "abc",
      })
      const data = yield* auth.all()
      expect(data["https://example.com"]).toBeDefined()
      expect(data["https://example.com/"]).toBeUndefined()
    }),
  )

  it.instance("set cleans up pre-existing trailing-slash entry", () =>
    Effect.gen(function* () {
      const auth = yield* Auth.Service
      yield* auth.set("https://example.com/", {
        type: "wellknown",
        key: "TOKEN",
        token: "old",
      })
      yield* auth.set("https://example.com", {
        type: "wellknown",
        key: "TOKEN",
        token: "new",
      })
      const data = yield* auth.all()
      const keys = Object.keys(data).filter((key) => key.includes("example.com"))
      expect(keys).toEqual(["https://example.com"])
      const entry = data["https://example.com"]!
      expect(entry.type).toBe("wellknown")
      if (entry.type === "wellknown") expect(entry.token).toBe("new")
    }),
  )

  it.instance("remove deletes both trailing-slash and normalized keys", () =>
    Effect.gen(function* () {
      const auth = yield* Auth.Service
      yield* auth.set("https://example.com", {
        type: "wellknown",
        key: "TOKEN",
        token: "abc",
      })
      yield* auth.remove("https://example.com/")
      const data = yield* auth.all()
      expect(data["https://example.com"]).toBeUndefined()
      expect(data["https://example.com/"]).toBeUndefined()
    }),
  )

  it.instance("set and remove are no-ops on keys without trailing slashes", () =>
    Effect.gen(function* () {
      const auth = yield* Auth.Service
      yield* auth.set("anthropic", {
        type: "api",
        key: "sk-test",
      })
      const data = yield* auth.all()
      expect(data["anthropic"]).toBeDefined()
      yield* auth.remove("anthropic")
      const after = yield* auth.all()
      expect(after["anthropic"]).toBeUndefined()
    }),
  )

  it.instance("mirrors api and oauth credentials to the core credential store", () =>
    Effect.gen(function* () {
      const auth = yield* Auth.Service
      const credentials = yield* Credential.Service
      yield* auth.set("anthropic", { type: "api", key: "sk-test" })
      expect(yield* credentials.list(Integration.ID.make("anthropic"))).toEqual([
        expect.objectContaining({
          integrationID: "anthropic",
          value: { type: "key", key: "sk-test" },
        }),
      ])

      yield* auth.set("openai", {
        type: "oauth",
        access: "access",
        refresh: "refresh",
        expires: 123,
        accountId: "acct",
        enterpriseUrl: "https://example.com",
      })
      expect(yield* credentials.list(Integration.ID.make("openai"))).toEqual([
        expect.objectContaining({
          value: {
            type: "oauth",
            methodID: "chatgpt-browser",
            access: "access",
            refresh: "refresh",
            expires: 123,
            metadata: { accountId: "acct", enterpriseUrl: "https://example.com" },
          },
        }),
      ])

      yield* auth.set("https://wellknown.example.com", { type: "wellknown", key: "TOKEN", token: "t" })
      expect(yield* credentials.list(Integration.ID.make("https://wellknown.example.com"))).toEqual([])
      yield* auth.remove("https://wellknown.example.com")
      yield* auth.remove("openai")
      yield* auth.remove("anthropic")
    }),
  )

  it.instance("resolves OAuth method ids from the integration registry when available", () =>
    Effect.gen(function* () {
      const auth = yield* Auth.Service
      const credentials = yield* Credential.Service
      yield* auth.set("coderrupee", {
        type: "oauth",
        access: "access",
        refresh: "refresh",
        expires: 123,
      })
      expect((yield* credentials.list(Integration.ID.make("coderrupee")))[0]?.value).toMatchObject({
        type: "oauth",
        methodID: "device",
      })
    }),
  )

  it.instance("merges core credentials over legacy auth and removes both", () =>
    Effect.gen(function* () {
      const auth = yield* Auth.Service
      const credentials = yield* Credential.Service
      yield* auth.set("anthropic", { type: "api", key: "legacy" })
      yield* credentials.create({
        integrationID: Integration.ID.make("anthropic"),
        value: Credential.Key.make({ type: "key", key: "core" }),
      })
      expect(yield* auth.get("anthropic")).toEqual({ type: "api", key: "core" })
      expect((yield* auth.all())["anthropic"]).toEqual({ type: "api", key: "core" })
      yield* auth.remove("anthropic")
      expect(yield* auth.get("anthropic")).toBeUndefined()
      expect(yield* credentials.list(Integration.ID.make("anthropic"))).toEqual([])
    }),
  )
})
