import { BlobService } from "@coderrupee/core/blob"
import { Global } from "@coderrupee/core/global"
import { InvalidRequestError, ResourceNotFoundError, ServiceUnavailableError } from "@coderrupee/protocol/errors"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { randomBytes } from "node:crypto"
import path from "node:path"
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

const authHeaders = (key: string | undefined, json = true): Record<string, string> => ({
  ...(json ? { "content-type": "application/json" } : {}),
  ...(key ? { authorization: `Bearer ${key}` } : {}),
})

type StoredBlob = { id: string; mime: string; bytes: number }
type VideoReason = "failed" | "cancelled" | "expired" | "unknown"
type StoredVideoJob = {
  id: string
  status: "running" | "completed" | "error"
  providerJobID?: string
  blobs?: StoredBlob[]
  error?: string
  reason?: VideoReason
  created: number
  updated: number
}

const jobsFile = () => path.join(Global.Path.data, "generate-video-jobs.json")

async function loadJobs(): Promise<Record<string, StoredVideoJob>> {
  try {
    const raw = await readFile(jobsFile(), "utf8")
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, StoredVideoJob>) : {}
  } catch {
    return {}
  }
}

async function saveJobs(jobs: Record<string, StoredVideoJob>) {
  const file = jobsFile()
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, JSON.stringify(jobs, null, 2))
}

const newVideoID = () => {
  const hex = randomBytes(6).toString("hex")
  const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
  const bytes = randomBytes(14)
  let tail = ""
  for (let index = 0; index < 14; index++) tail += alphabet[bytes[index]! % alphabet.length]
  return `video_${hex}${tail}`
}

const videoJobResponse = (job: StoredVideoJob) => {
  if (job.status === "completed") {
    return { id: job.id, status: "completed" as const, blobs: job.blobs ?? [] }
  }
  if (job.status === "error") {
    return {
      id: job.id,
      status: "error" as const,
      error: job.error ?? "Video generation failed",
      reason: job.reason ?? "failed",
    }
  }
  return { id: job.id, status: "running" as const }
}

const reasonFromProvider = (value: unknown): VideoReason => {
  const text = String(value ?? "").toLowerCase()
  if (text.includes("cancel")) return "cancelled"
  if (text.includes("expire")) return "expired"
  if (text.includes("fail")) return "failed"
  return "unknown"
}

const providerErrorText = (body: unknown, fallback: string) => {
  if (typeof body === "string" && body.trim()) return body
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>
    const nested = record.error
    if (typeof nested === "string") return nested
    if (nested && typeof nested === "object" && typeof (nested as Record<string, unknown>).message === "string") {
      return String((nested as Record<string, unknown>).message)
    }
    if (typeof record.message === "string") return record.message
  }
  return fallback
}

export const GenerateHandler = HttpApiBuilder.group(Api, "server.generate", (handlers) =>
  Effect.gen(function* () {
    const blobs = yield* BlobService.Service

    const storeVideo = async (bytes: Uint8Array, mime: string, name: string): Promise<StoredBlob> => {
      const info = await Effect.runPromise(blobs.create({ mime, data: bytes, name }))
      return { id: String(info.id), mime: info.mime, bytes: info.bytes }
    }

    const downloadVideo = async (url: string, name: string): Promise<StoredBlob> => {
      const response = await fetch(url, {
        headers: url.startsWith(baseUrl().replace(/\/+$/, "")) && apiKey() ? { authorization: `Bearer ${apiKey()}` } : {},
        signal: AbortSignal.timeout(120_000),
      })
      if (!response.ok) throw new Error(`Video download returned ${response.status}`)
      const bytes = new Uint8Array(await response.arrayBuffer())
      return storeVideo(bytes, response.headers.get("content-type") ?? "video/mp4", name)
    }

    const pollVideo = async (job: StoredVideoJob): Promise<StoredVideoJob> => {
      if (job.status !== "running" || !job.providerJobID) return job
      const key = apiKey()
      const base = baseUrl().replace(/\/+$/, "")
      let response: Response
      try {
        response = await fetch(`${base}/videos/${encodeURIComponent(job.providerJobID)}`, {
          headers: authHeaders(key, false),
          signal: AbortSignal.timeout(60_000),
        })
      } catch (error) {
        return {
          ...job,
          status: "error",
          reason: "unknown",
          error: `Video provider poll failed: ${error instanceof Error ? error.message : String(error)}`,
          updated: Date.now(),
        }
      }
      if (!response.ok) {
        const detail = await response.text().catch(() => "")
        return {
          ...job,
          status: "error",
          reason: "unknown",
          error: `Video provider returned ${response.status}${detail ? `: ${detail}` : ""}`,
          updated: Date.now(),
        }
      }
      const body = (await response.json().catch(() => ({}))) as Record<string, unknown>
      const status = String(body.status ?? "").toLowerCase()
      if (["failed", "error", "cancelled", "canceled", "expired"].includes(status)) {
        return {
          ...job,
          status: "error",
          reason: status.includes("cancel") ? "cancelled" : status.includes("expire") ? "expired" : reasonFromProvider(status),
          error: providerErrorText(body, `Video generation ${status}`),
          updated: Date.now(),
        }
      }
      if (["completed", "complete", "succeeded", "done"].includes(status)) {
        const sources: Array<unknown> = []
        for (const field of ["videos", "data", "output", "outputs"]) {
          const value = body[field]
          if (Array.isArray(value)) sources.push(...value)
          else if (typeof value === "string" || (value && typeof value === "object")) sources.push(value)
        }
        const created: StoredBlob[] = []
        for (const [index, source] of sources.entries()) {
          try {
            if (typeof source === "string") {
              if (/^https?:\/\//.test(source)) {
                created.push(await downloadVideo(source, `${job.id}-${index}.mp4`))
              } else if (source.length > 0) {
                created.push(await storeVideo(new Uint8Array(Buffer.from(source, "base64")), "video/mp4", `${job.id}-${index}.mp4`))
              }
              continue
            }
            if (!source || typeof source !== "object") continue
            const item = source as Record<string, unknown>
            const url = typeof item.url === "string" ? item.url : typeof item.uri === "string" ? item.uri : undefined
            if (url) {
              created.push(await downloadVideo(url, `${job.id}-${index}.mp4`))
              continue
            }
            const data =
              typeof item.b64_json === "string"
                ? item.b64_json
                : typeof item.data === "string"
                  ? item.data
                  : typeof item.base64 === "string"
                    ? item.base64
                    : undefined
            if (data) {
              created.push(
                await storeVideo(
                  new Uint8Array(Buffer.from(data, "base64")),
                  typeof item.mime === "string" ? item.mime : "video/mp4",
                  `${job.id}-${index}.mp4`,
                ),
              )
            }
          } catch {
            // Try the next source or the content endpoint fallback below.
          }
        }
        if (created.length === 0) {
          try {
            const content = await fetch(`${base}/videos/${encodeURIComponent(job.providerJobID)}/content`, {
              headers: authHeaders(key, false),
              signal: AbortSignal.timeout(120_000),
            })
            if (content.ok) {
              const bytes = new Uint8Array(await content.arrayBuffer())
              created.push(
                await storeVideo(bytes, content.headers.get("content-type") ?? "video/mp4", `${job.id}.mp4`),
              )
            }
          } catch {
            // Handled as an error below.
          }
        }
        if (created.length === 0) {
          return {
            ...job,
            status: "error",
            reason: "failed",
            error: "Video provider completed without video output",
            updated: Date.now(),
          }
        }
        return { ...job, status: "completed", blobs: created, updated: Date.now() }
      }
      return job
    }

    const text = (payload: { prompt: string; model?: { id: string } | null }) =>
      Effect.gen(function* () {
        yield* ensureConfigured()
        const key = apiKey()
        const model = payload.model?.id ?? process.env.CODERRUPEE_GENERATE_MODEL ?? "gpt-4o-mini"
        const response = yield* Effect.tryPromise({
          try: () =>
            fetch(`${baseUrl().replace(/\/+$/, "")}/chat/completions`, {
              method: "POST",
              headers: authHeaders(key),
              body: JSON.stringify({ model, messages: [{ role: "user", content: payload.prompt }] }),
              signal: AbortSignal.timeout(120_000),
            }),
          catch: (error) =>
            unavailable("generate", `Text request failed: ${error instanceof Error ? error.message : String(error)}`),
        })
        if (!response.ok) {
          const detail = yield* Effect.tryPromise({ try: () => response.text(), catch: () => new Error("failed") }).pipe(
            Effect.orElseSucceed(() => ""),
          )
          return yield* Effect.fail(unavailable("generate", `Text provider returned ${response.status}: ${detail}`))
        }
        const body = (yield* Effect.tryPromise({
          try: () => response.json() as Promise<{ choices?: Array<{ message?: { content?: string } }>; text?: string }>,
          catch: () => unavailable("generate", "Text provider returned invalid JSON"),
        })) as { choices?: Array<{ message?: { content?: string } }>; text?: string }
        return { data: { text: body.choices?.[0]?.message?.content ?? body.text ?? "" } }
      })

    const decisions = (payload: {
      model: { id: string }
      input: ReadonlyArray<Record<string, unknown>>
      questions: ReadonlyArray<Record<string, unknown>>
    }) =>
      Effect.gen(function* () {
        yield* ensureConfigured()
        const key = apiKey()
        const evidence = payload.input
          .map((part) => {
            if (part.type === "text" && typeof part.text === "string") return part.text
            if (part.type === "json") return JSON.stringify(part.value)
            if (part.type === "file") return `[file ${String(part.name ?? "")} ${String(part.mime ?? "")}]`
            return ""
          })
          .join("\n")
        const response = yield* Effect.tryPromise({
          try: () =>
            fetch(`${baseUrl().replace(/\/+$/, "")}/chat/completions`, {
              method: "POST",
              headers: authHeaders(key),
              body: JSON.stringify({
                model: payload.model.id,
                response_format: { type: "json_object" },
                messages: [
                  {
                    role: "system",
                    content:
                      'Return only a JSON object {"answers":[...]}. Each answer must have the question name and one of: {"type":"predicate","name","probability"} (0..1), {"type":"choice","name","choice","probabilities":[{"value","probability"}],"confidence"}, {"type":"score","name","score","probabilities":[{"value","label","probability"}],"confidence"}, or {"type":"error","name","reason"}.',
                  },
                  {
                    role: "user",
                    content: JSON.stringify({ input: evidence, questions: payload.questions }),
                  },
                ],
              }),
              signal: AbortSignal.timeout(120_000),
            }),
          catch: (error) =>
            unavailable("generate", `Decision request failed: ${error instanceof Error ? error.message : String(error)}`),
        })
        if (!response.ok) {
          const detail = yield* Effect.tryPromise({ try: () => response.text(), catch: () => new Error("failed") }).pipe(
            Effect.orElseSucceed(() => ""),
          )
          return yield* Effect.fail(
            unavailable("generate", `Decision provider returned ${response.status}: ${detail}`),
          )
        }
        const body = (yield* Effect.tryPromise({
          try: () => response.json() as Promise<{ choices?: Array<{ message?: { content?: string } }> }>,
          catch: () => unavailable("generate", "Decision provider returned invalid JSON"),
        })) as { choices?: Array<{ message?: { content?: string } }> }
        const content = body.choices?.[0]?.message?.content ?? "{}"
        let parsed: { answers?: unknown[] } = {}
        try {
          const cleaned = content.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim()
          const value = JSON.parse(cleaned)
          if (value && typeof value === "object") parsed = value as { answers?: unknown[] }
        } catch {
          parsed = {}
        }
        const rawAnswers = Array.isArray(parsed.answers) ? parsed.answers : []
        const answers = payload.questions.map((question) => {
          const name = String(question.name ?? "")
          const match = rawAnswers.find(
            (answer) => answer && typeof answer === "object" && (answer as Record<string, unknown>).name === name,
          )
          return (
            match ?? {
              type: "error",
              name,
              reason: "invalid_response",
            }
          )
        })
        return { data: { answers } } as any
      })

    return handlers
      .handle("experimental.generate.textLegacy", (ctx) => text(ctx.payload))
      .handle("experimental.generate.text", (ctx) => text(ctx.payload))
      .handle("experimental.generate.decisions", (ctx) =>
        decisions({
          model: ctx.payload.model,
          input: ctx.payload.input,
          questions: ctx.payload.questions,
        }),
      )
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
            catch: (error) =>
              unavailable("generate", `Transcription request failed: ${error instanceof Error ? error.message : String(error)}`),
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
      .handle("experimental.generate.video.create", (ctx) =>
        Effect.gen(function* () {
          yield* ensureConfigured()
          const key = apiKey()
          const response = yield* Effect.tryPromise({
            try: () =>
              fetch(`${baseUrl().replace(/\/+$/, "")}/videos`, {
                method: "POST",
                headers: authHeaders(key),
                body: JSON.stringify({
                  model: ctx.payload.model.id,
                  prompt: ctx.payload.prompt,
                  ...(ctx.payload.duration === undefined ? {} : { seconds: ctx.payload.duration }),
                  ...(ctx.payload.aspect === undefined ? {} : { size: ctx.payload.aspect }),
                  ...(ctx.payload.resolution === undefined ? {} : { resolution: ctx.payload.resolution }),
                  ...(ctx.payload.sound === undefined ? {} : { sound: ctx.payload.sound }),
                }),
                signal: AbortSignal.timeout(120_000),
              }),
            catch: (error) =>
              unavailable("generate", `Video request failed: ${error instanceof Error ? error.message : String(error)}`),
          })
          if (!response.ok) {
            const detail = yield* Effect.tryPromise({ try: () => response.text(), catch: () => new Error("failed") }).pipe(
              Effect.orElseSucceed(() => ""),
            )
            return yield* Effect.fail(unavailable("generate", `Video provider returned ${response.status}: ${detail}`))
          }
          const body = (yield* Effect.tryPromise({
            try: () => response.json() as Promise<Record<string, unknown>>,
            catch: () => unavailable("generate", "Video provider returned invalid JSON"),
          })) as Record<string, unknown>
          const providerJobID = typeof body.id === "string" ? body.id : undefined
          if (!providerJobID) {
            return yield* Effect.fail(unavailable("generate", "Video provider returned no job id"))
          }
          const id = newVideoID()
          const now = Date.now()
          const job: StoredVideoJob = {
            id,
            status: "running",
            providerJobID,
            created: now,
            updated: now,
          }
          yield* Effect.promise(async () => {
            const jobs = await loadJobs()
            jobs[id] = job
            await saveJobs(jobs)
          })
          return { data: { id, status: "running" as const } } as any
        }),
      )
      .handle("experimental.generate.video.get", (ctx) =>
        Effect.gen(function* () {
          const jobs = yield* Effect.promise(() => loadJobs())
          const existing = jobs[ctx.params.id]
          if (!existing) {
            return yield* new ResourceNotFoundError({
              resource: "generate-video",
              id: ctx.params.id,
              message: `Video job not found: ${ctx.params.id}`,
            })
          }
          const next = yield* Effect.promise(async () => {
            const updated = await pollVideo(existing)
            if (updated !== existing) {
              const current = await loadJobs()
              current[ctx.params.id] = updated
              await saveJobs(current)
            }
            return updated
          })
          return { data: videoJobResponse(next) } as any
        }),
      )
  }),
)
