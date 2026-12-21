import { expect } from "bun:test"
import { RequestExecutor } from "@coderrupee/ai/route"
import { Credential } from "@coderrupee/core/credential"
import { Integration } from "@coderrupee/core/integration"
import { Voice } from "@coderrupee/core/voice"
import { Effect, Layer } from "effect"
import { HttpClientRequest, HttpClientResponse } from "effect/http"
import { TestClock } from "effect/testing"
import { testEffect } from "./lib/effect"

const it = testEffect(Layer.empty)

function withEnv<A, E, R>(vars: Record<string, string | undefined>, effect: () => Effect.Effect<A, E, R>) {
  return Effect.acquireUseRelease(
    Effect.sync(() => {
      const previous = Object.fromEntries(Object.keys(vars).map((key) => [key, process.env[key]]))
      for (const [key, value] of Object.entries(vars)) {
        if (value === undefined) delete process.env[key]
        else process.env[key] = value
      }
      return previous
    }),
    effect,
    (previous) =>
      Effect.sync(() => {
        for (const [key, value] of Object.entries(previous)) {
          if (value === undefined) delete process.env[key]
          else process.env[key] = value
        }
      }),
  )
}

const credential = (id: string, method: "key" | "oauth") => ({
  type: "credential" as const,
  id: Credential.ID.make(id),
  label: id,
  method,
})

const keys: Record<string, string> = {
  active: "sk-active",
  stored: "sk-stored",
  XAI_API_KEY: "xai-env-key",
  GEMINI_API_KEY: "gemini-env-key",
  CODERUPEE_API_KEY: "coderrupee-env-key",
}

// A ChatGPT sign-in can't start voice sessions, so resolving one fails the test; a Console sign-in can.
const resolveCredential: Integration.Interface["connection"]["resolve"] = (connection) => {
  if (connection.type === "env") return Effect.succeed(Credential.Key.make({ type: "key", key: keys[connection.name] }))
  if (connection.id === "chatgpt") return Effect.die("a ChatGPT sign-in was resolved")
  if (connection.id === "console")
    return Effect.succeed(
      Credential.OAuth.make({
        type: "oauth",
        methodID: Integration.MethodID.make("device"),
        access: "console-access",
        refresh: "console-refresh",
        expires: 1,
        metadata: { orgID: "wrk_console" },
      }),
    )
  return Effect.succeed(Credential.Key.make({ type: "key", key: keys[connection.id] }))
}

const unused = () => Effect.die("unused")

const mockIntegration = (
  connections: (id: Integration.ID) => Integration.Info["connections"],
  resolve: Integration.Interface["connection"]["resolve"] = () => Effect.die("Voice.models resolved a credential"),
) =>
  Layer.mock(Integration.Service, {
    get: (id) => Effect.succeed(new Integration.Info({ id, name: id, methods: [], connections: connections(id) })),
    connection: {
      active: unused,
      resolve,
      key: unused,
      oauth: unused,
      command: unused,
      update: unused,
      remove: unused,
    },
    attempt: { status: unused, complete: unused, cancel: unused },
    command: { status: unused, cancel: unused },
  })

// Starts a session with each integration's connections, recording the requests it sends upstream.
const start = (
  model: string,
  connections: Partial<Record<string, Integration.Info["connections"]>>,
  requests: HttpClientRequest.HttpClientRequest[],
) =>
  Effect.flatMap(Voice.Service, (voice) =>
    voice.session({
      model,
      transport:
        model.startsWith("grok-") || model.startsWith("gemini-")
          ? { type: "websocket" }
          : { type: "webrtc", sdp: "v=0" },
    }),
  ).pipe(
    Effect.provide(
      Voice.layer.pipe(
        Layer.provide(
          Layer.mergeAll(
            mockIntegration((id) => connections[id] ?? [], resolveCredential),
            Layer.mock(RequestExecutor.Service, {
              execute: (req) =>
                Effect.sync(() => {
                  requests.push(req)
                  return HttpClientResponse.fromWeb(
                    req,
                    model.startsWith("gemini-")
                      ? Response.json({ name: "auth_tokens/ek_gemini" })
                      : model.startsWith("grok-")
                        ? Response.json({ value: "ek_xai", expires_at: 1760000999 })
                        : Response.json({ transport: { sdp: "v=0\r\no=answer\r\n" } }),
                  )
                }),
            }),
          ),
        ),
      ),
    ),
  )

it.effect("uses the first key or env connection Integration lists and never a ChatGPT sign-in", () =>
  Effect.gen(function* () {
    yield* TestClock.setTime(1760000000_000)
    const requests: HttpClientRequest.HttpClientRequest[] = []
    const call = (model: string, connections: Partial<Record<string, Integration.Info["connections"]>>) =>
      start(model, connections, requests)

    yield* call("gpt-live-1", { openai: [credential("active", "key"), credential("stored", "key")] })
    yield* call("gpt-live-1", { openai: [credential("chatgpt", "oauth"), credential("stored", "key")] })
    const grok = yield* call("grok-voice-3.0", { xai: [{ type: "env", name: "XAI_API_KEY" }] })
    const gemini = yield* call("gemini-3.8-live", { google: [{ type: "env", name: "GEMINI_API_KEY" }] })
    expect(requests.map((req) => req.headers.authorization ?? req.headers["x-goog-api-key"])).toEqual([
      "Bearer sk-active",
      "Bearer sk-stored",
      "Bearer xai-env-key",
      "gemini-env-key",
    ])
    expect(grok).toEqual({
      type: "websocket",
      url: "wss://api.x.ai/v1/realtime?model=grok-voice-3.0",
      token: "ek_xai",
      expiresAt: 1760000999,
    })
    expect(gemini).toEqual({
      type: "websocket",
      url: "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained",
      token: "auth_tokens/ek_gemini",
      expiresAt: 1760000060,
    })

    const signInOnly = yield* call("gpt-live-1", { openai: [credential("chatgpt", "oauth")] }).pipe(Effect.flip)
    expect(signInOnly._tag).toBe("Voice.UnavailableError")
    expect(signInOnly.message).toContain("OpenAI API key")

    const missingGoogle = yield* call("gemini-3.8-live", {}).pipe(Effect.flip)
    expect(missingGoogle).toMatchObject({ _tag: "Voice.UnavailableError", service: "google" })
    expect(missingGoogle.message).toContain("GEMINI_API_KEY")
  }),
)

it.effect("uses a configured self-hosted GPT-Live endpoint with a CoderRupee connection only without an OpenAI key", () =>
  Effect.gen(function* () {
    const requests: HttpClientRequest.HttpClientRequest[] = []
    const console = { coderrupee: [credential("console", "oauth")] }

    const unconfigured = yield* withEnv({ CODERRUPEE_VOICE_LIVE_BASE_URL: undefined }, () =>
      start("gpt-live-1", { openai: [credential("chatgpt", "oauth")], ...console }, requests).pipe(Effect.flip),
    )
    expect(unconfigured).toMatchObject({ _tag: "Voice.UnavailableError", service: "openai" })

    yield* withEnv({ CODERRUPEE_VOICE_LIVE_BASE_URL: "https://voice.example.test/v1" }, () =>
      Effect.gen(function* () {
        yield* start("gpt-live-1", { openai: [credential("chatgpt", "oauth")], ...console }, requests)
        yield* start("gpt-live-1", { coderrupee: [{ type: "env", name: "CODERUPEE_API_KEY" }] }, requests)
        yield* start("gpt-live-1", { openai: [credential("active", "key")], ...console }, requests)
        expect(
          requests.map((req): (string | undefined)[] => [
            req.url,
            req.headers.authorization,
            req.headers["x-org-id"],
          ]),
        ).toEqual([
          ["https://voice.example.test/v1/live/sessions", "Bearer console-access", "wrk_console"],
          ["https://voice.example.test/v1/live/sessions", "Bearer coderrupee-env-key", undefined],
          ["https://api.openai.com/v1/live/sessions", "Bearer sk-active", undefined],
        ])

        const realtime = yield* start("gpt-realtime-2.1", console, requests).pipe(Effect.flip)
        expect(realtime).toMatchObject({ _tag: "Voice.UnavailableError", service: "openai" })
        expect(requests).toHaveLength(3)
      }),
    )
  }),
)

it.effect("lists voice models with availability and default without resolving credentials", () =>
  Effect.gen(function* () {
    const list = (connections: Partial<Record<string, Integration.Info["connections"]>>) =>
      Effect.flatMap(Voice.Service, (voice) => voice.models()).pipe(
        Effect.provide(
          Voice.layer.pipe(
            Layer.provide(
              Layer.mergeAll(
                mockIntegration((id) => connections[id] ?? []),
                Layer.mock(RequestExecutor.Service, {}),
              ),
            ),
          ),
        ),
      )

    const summary = (connections: Partial<Record<string, Integration.Info["connections"]>>) =>
      list(connections).pipe(
        Effect.map((result) => ({
          models: result.models.map((item) => [item.model, item.provider, item.available]),
          default: result.default,
        })),
      )

    expect(yield* list({ openai: [credential("active", "key")] })).toEqual({
      models: [
        {
          model: "gpt-live-1",
          name: "GPT-Live 1",
          engine: "openai-live",
          provider: "openai",
          transports: ["webrtc"],
          available: true,
        },
        {
          model: "gpt-realtime-2.1",
          name: "GPT-Realtime-2.1",
          engine: "openai-realtime",
          provider: "openai",
          transports: ["webrtc", "websocket"],
          available: true,
        },
        {
          model: "grok-voice-3.0",
          name: "Grok Voice 3.0",
          engine: "xai-realtime",
          provider: "xai",
          transports: ["websocket"],
          available: false,
        },
        {
          model: "gemini-3.8-live",
          name: "Gemini 3.8 Live",
          engine: "gemini-live",
          provider: "google",
          transports: ["websocket"],
          available: false,
        },
      ],
      default: "gpt-live-1",
    })

    expect(
      yield* summary({
        openai: [credential("chatgpt", "oauth")],
        xai: [{ type: "env", name: "XAI_API_KEY" }],
        google: [credential("gemini", "key")],
      }),
    ).toEqual({
      models: [
        ["gpt-live-1", "openai", false],
        ["gpt-realtime-2.1", "openai", false],
        ["grok-voice-3.0", "xai", true],
        ["gemini-3.8-live", "google", true],
      ],
      default: "grok-voice-3.0",
    })

    expect(
      yield* summary({ openai: [credential("chatgpt", "oauth")], coderrupee: [credential("console", "oauth")] }),
    ).toEqual({
      models: [
        ["gpt-live-1", "openai", false],
        ["gpt-realtime-2.1", "openai", false],
        ["grok-voice-3.0", "xai", false],
        ["gemini-3.8-live", "google", false],
      ],
      default: undefined,
    })

    yield* withEnv({ CODERRUPEE_VOICE_LIVE_BASE_URL: "https://voice.example.test/v1" }, () =>
      Effect.gen(function* () {
        expect(
          yield* summary({ openai: [credential("chatgpt", "oauth")], coderrupee: [credential("console", "oauth")] }),
        ).toEqual({
          models: [
            ["gpt-live-1", "coderrupee", true],
            ["gpt-realtime-2.1", "openai", false],
            ["grok-voice-3.0", "xai", false],
            ["gemini-3.8-live", "google", false],
          ],
          default: "gpt-live-1",
        })
      }),
    )

    expect(yield* summary({ openai: [credential("chatgpt", "oauth")] })).toEqual({
      models: [
        ["gpt-live-1", "openai", false],
        ["gpt-realtime-2.1", "openai", false],
        ["grok-voice-3.0", "xai", false],
        ["gemini-3.8-live", "google", false],
      ],
      default: undefined,
    })
  }),
)

it.effect("rejects unsupported models and transports before network I/O", () =>
  Effect.gen(function* () {
    const voiceLayer = (connections: Partial<Record<string, Integration.Info["connections"]>>) =>
      Voice.layer.pipe(
        Layer.provide(
          Layer.mergeAll(
            mockIntegration((id) => connections[id] ?? [], resolveCredential),
            Layer.mock(RequestExecutor.Service, {
              execute: () => Effect.die("unsupported request reached the network"),
            }),
          ),
        ),
      )

    const unsupported = yield* Effect.flatMap(Voice.Service, (voice) =>
      voice.session({ model: "unknown", transport: { type: "websocket" } }),
    ).pipe(Effect.provide(voiceLayer({})), Effect.flip)
    expect(unsupported).toMatchObject({ _tag: "Voice.InvalidRequestError" })
    expect(unsupported.message).toBe(
      "Unsupported voice model: unknown. This server lists gpt-live-1, gpt-realtime-2.1, grok-voice-3.0, gemini-3.8-live.",
    )

    const badTransport = yield* Effect.flatMap(Voice.Service, (voice) =>
      voice.session({ model: "grok-voice-3.0", transport: { type: "webrtc", sdp: "v=0" } }),
    ).pipe(Effect.provide(voiceLayer({ xai: [{ type: "env", name: "XAI_API_KEY" }] })), Effect.flip)
    expect(badTransport).toMatchObject({ _tag: "Voice.InvalidRequestError" })
    expect(badTransport.message).toContain("only supports websocket transport")
  }),
)
