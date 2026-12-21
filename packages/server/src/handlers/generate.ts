import { InvalidRequestError, ResourceNotFoundError, ServiceUnavailableError } from "@coderrupee/protocol/errors"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "../api"

const baseUrl = () => process.env.CODERRUPEE_GENERATE_BASE_URL ?? process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1"
const apiKey = () => process.env.CODERRUPEE_GENERATE_API_KEY ?? process.env.OPENAI_API_KEY

const ensureConfigured = () =>
  apiKey() || process.env.CODERRUPEE_GENERATE_BASE_URL || process.env.OPENAI_BASE_URL
    ? Effect.void
    : Effect.fail(
        new ServiceUnavailableError({
          message: "No generation provider is configured; set OPENAI_API_KEY or CODERRUPEE_GENERATE_BASE_URL",
          service: "generate",
        }),
      )

const unavailable = (service: string, detail: string) =>
  new ServiceUnavailableError({ message: detail, service })

export const GenerateHandler = HttpApiBuilder.group(Api, "server.generate", (handlers) =>
  handlers
    .handle("experimental.generate.transcription", (ctx) =>
      Effect.gen(function* () {
        yield* ensureConfigured()
        const key = apiKey()
        const bytes = Buffer.from(ctx.payload.audio.data, "base64")
        const form = new FormData()
        form.append("file", new Blob([bytes], { type: ctx.payload.audio.mime }), ctx.payload.audio.name ?? "audio")
        form.append("model", ctx.payload.model ?? "whisper-1")
        if (ctx.payload.language) form.append("language", ctx.payload.language)
        if (ctx.payload.prompt) form.append("prompt", ctx.payload.prompt)
        const response = yield* Effect.tryPromise({
          try: () =>
            fetch(`${baseUrl().replace(/\/+$/, "")}/audio/transcriptions`, {
              method: "POST",
              headers: key ? { authorization: `Bearer ${key}` } : {},
              body: form,
              signal: AbortSignal.timeout(60_000),
            }),
          catch: (error) => unavailable("generate", `Transcription request failed: ${error instanceof Error ? error.message : String(error)}`),
        })
        if (!response.ok) {
          const detail = yield* Effect.tryPromise({
            try: () => response.text(),
            catch: () => new Error("failed"),
          }).pipe(Effect.orElseSucceed(() => ""))
          return yield* Effect.fail(unavailable("generate", `Transcription provider returned ${response.status}: ${detail}`))
        }
        const body = (yield* Effect.tryPromise({
          try: () => response.json() as Promise<{ text?: string; language?: string }>,
          catch: () => unavailable("generate", "Transcription provider returned invalid JSON"),
        })) as { text?: string; language?: string }
        return { text: body.text ?? "", ...(body.language ? { language: body.language } : {}) }
      }),
    )
    .handle("experimental.generate.speech", (ctx) =>
      Effect.gen(function* () {
        yield* ensureConfigured()
        const key = apiKey()
        const format = ctx.payload.format ?? "mp3"
        const response = yield* Effect.tryPromise({
          try: () =>
            fetch(`${baseUrl().replace(/\/+$/, "")}/audio/speech`, {
              method: "POST",
              headers: {
                "content-type": "application/json",
                ...(key ? { authorization: `Bearer ${key}` } : {}),
              },
              body: JSON.stringify({
                model: ctx.payload.model ?? "tts-1",
                input: ctx.payload.text,
                voice: ctx.payload.voice ?? "alloy",
                response_format: format,
                ...(ctx.payload.speed === undefined ? {} : { speed: ctx.payload.speed }),
              }),
              signal: AbortSignal.timeout(60_000),
            }),
          catch: (error) => unavailable("generate", `Speech request failed: ${error instanceof Error ? error.message : String(error)}`),
        })
        if (!response.ok) {
          const detail = yield* Effect.tryPromise({
            try: () => response.text(),
            catch: () => new Error("failed"),
          }).pipe(Effect.orElseSucceed(() => ""))
          return yield* Effect.fail(unavailable("generate", `Speech provider returned ${response.status}: ${detail}`))
        }
        const bytes = Buffer.from(yield* Effect.tryPromise({
          try: () => response.arrayBuffer(),
          catch: () => unavailable("generate", "Speech provider response could not be read"),
        }))
        return {
          audio: {
            data: bytes.toString("base64"),
            mime: format === "wav" ? "audio/wav" : format === "pcm" ? "audio/pcm" : `audio/${format}`,
            name: `speech.${format}`,
          },
        }
      }),
    )
    .handle("experimental.generate.image", (ctx) =>
      Effect.gen(function* () {
        yield* ensureConfigured()
        const key = apiKey()
        const modelID = ctx.payload.model.id
        const response = yield* Effect.tryPromise({
          try: () =>
            fetch(`${baseUrl().replace(/\/+$/, "")}/images/generations`, {
              method: "POST",
              headers: {
                "content-type": "application/json",
                ...(key ? { authorization: `Bearer ${key}` } : {}),
              },
              body: JSON.stringify({
                model: modelID,
                prompt: ctx.payload.prompt,
                n: ctx.payload.n ?? 1,
                ...(ctx.payload.aspect === undefined ? {} : { size: ctx.payload.aspect }),
              }),
              signal: AbortSignal.timeout(120_000),
            }),
          catch: (error) => unavailable("generate", `Image request failed: ${error instanceof Error ? error.message : String(error)}`),
        })
        if (!response.ok) {
          const detail = yield* Effect.tryPromise({
            try: () => response.text(),
            catch: () => new Error("failed"),
          }).pipe(Effect.orElseSucceed(() => ""))
          return yield* Effect.fail(unavailable("generate", `Image provider returned ${response.status}: ${detail}`))
        }
        const body = (yield* Effect.tryPromise({
          try: () => response.json() as Promise<{ data?: Array<{ b64_json?: string; url?: string }> }>,
          catch: () => unavailable("generate", "Image provider returned invalid JSON"),
        })) as { data?: Array<{ b64_json?: string; url?: string }> }
        const images = yield* Effect.forEach(body.data ?? [], (item) =>
          Effect.gen(function* () {
            if (item.b64_json) {
              return { type: "image" as const, data: item.b64_json, mime: "image/png" }
            }
            if (!item.url) return yield* Effect.fail(unavailable("generate", "Image provider returned no image data"))
            const fetched = yield* Effect.tryPromise({
              try: () => fetch(item.url!, { signal: AbortSignal.timeout(60_000) }),
              catch: () => unavailable("generate", "Failed to download generated image"),
            })
            if (!fetched.ok) return yield* Effect.fail(unavailable("generate", `Image download returned ${fetched.status}`))
            const bytes = Buffer.from(yield* Effect.tryPromise({
              try: () => fetched.arrayBuffer(),
              catch: () => unavailable("generate", "Failed to read generated image"),
            }))
            return {
              type: "image" as const,
              data: bytes.toString("base64"),
              mime: fetched.headers.get("content-type") ?? "image/png",
            }
          }),
        )
        return { images }
      }),
    )
    .handle("experimental.generate.video.create", () =>
      Effect.fail(
        unavailable(
          "generate",
          "Video generation is not supported by the configured providers; use an existing video model integration",
        ),
      ),
    )
    .handle("experimental.generate.video.get", (ctx) =>
      Effect.fail(
        new ResourceNotFoundError({
          resource: "generate-video",
          id: ctx.params.videoID,
          message: `Video job not found: ${ctx.params.videoID}`,
        }),
      ),
    ),
)
