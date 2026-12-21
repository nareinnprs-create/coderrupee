/**
 * Backend contract for the experimental generate routes. The server may not implement all of them yet; missing routes
 * report `unsupported` and missing provider/model configuration reports `provider-missing`.
 */
export const GENERATE_CONTRACT = {
  transcription: "POST /api/experimental/generate/transcription",
  speech: "POST /api/experimental/generate/speech",
  image: "POST /api/experimental/generate/image",
  videoCreate: "POST /api/experimental/generate/video",
  videoGet: "GET /api/experimental/generate/video/:videoID",
} as const

export type GenerateMode = "image" | "speech" | "transcription" | "video"

export type GenerateErrorKind = "unsupported" | "provider-missing" | "error"

export type GenerateMedia = {
  readonly mime: string
  readonly url?: string
  readonly dataUrl?: string
}

export type GenerateOutcome =
  | {
      readonly status: "ok"
      readonly kind: "text"
      readonly text: string
    }
  | {
      readonly status: "ok"
      readonly kind: "media"
      readonly media: readonly GenerateMedia[]
      readonly text?: string
    }
  | {
      readonly status: "pending"
      readonly id: string
    }
  | {
      readonly status: "error"
      readonly kind: GenerateErrorKind
      readonly message: string
    }

export type GenerateRequestOptions = {
  readonly baseUrl?: string
  readonly password?: string
  readonly fetch?: typeof globalThis.fetch
  readonly signal?: AbortSignal
}

type Fetch = typeof globalThis.fetch

function objectRecord(value: unknown): Readonly<Record<string, unknown>> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined

  return Object.fromEntries(Object.entries(value))
}

function stringField(record: Readonly<Record<string, unknown>>, key: string) {
  const value = record[key]

  return typeof value === "string" && value.length > 0 ? value : undefined
}

function unwrap(value: unknown): unknown {
  const record = objectRecord(value)

  if (record && "data" in record && record.data !== undefined) return record.data

  return value
}

function errorMessage(value: unknown, status: number): string {
  const record = objectRecord(value)
  const nested = objectRecord(record?.error)
  const message = stringField(nested ?? {}, "message") ?? stringField(record ?? {}, "message")

  return message ?? `HTTP ${status}`
}

export function classifyGenerateError(status: number, message: string): GenerateErrorKind {
  if (/provider|model|api key|apikey|credential|not configured|missing .*key|no .*model/i.test(message)) {
    return "provider-missing"
  }
  if (status === 404 || status === 405 || status === 501) return "unsupported"
  if (status === 503) return "provider-missing"

  return "error"
}

function mediaFrom(value: unknown, fallbackMime: string): GenerateMedia | undefined {
  if (typeof value === "string" && value.length > 0) {
    if (/^(data:|https?:|blob:)/i.test(value)) {
      return value.startsWith("data:")
        ? { mime: value.slice(5).split(/[;,]/)[0] || fallbackMime, dataUrl: value }
        : { mime: fallbackMime, url: value }
    }

    return { mime: fallbackMime, dataUrl: `data:${fallbackMime};base64,${value}` }
  }
  const record = objectRecord(value)

  if (!record) return undefined
  const mime = stringField(record, "mime") ?? stringField(record, "mimeType") ?? stringField(record, "contentType") ?? fallbackMime
  const url = stringField(record, "url") ?? stringField(record, "uri")
  const data = stringField(record, "dataUrl") ?? stringField(record, "data") ?? stringField(record, "base64") ?? stringField(record, "b64_json")

  if (url) return { mime, url }
  if (data) return data.startsWith("data:") ? { mime, dataUrl: data } : { mime, dataUrl: `data:${mime};base64,${data}` }

  return undefined
}

function mediaList(value: unknown, fallbackMime: string): GenerateMedia[] {
  if (Array.isArray(value)) {
    return value.flatMap((item) => {
      const media = mediaFrom(item, fallbackMime)

      return media ? [media] : []
    })
  }
  const media = mediaFrom(value, fallbackMime)

  return media ? [media] : []
}

/** Normalizes the various generate route response shapes into text, media or a pending video job. */
export function parseGenerateOutcome(value: unknown, mode: GenerateMode): GenerateOutcome {
  const data = unwrap(value)
  const record = objectRecord(data)

  if (typeof data === "string") {
    if (mode === "transcription" || mode === "speech") return { status: "ok", kind: "text", text: data }

    return mediaList(data, mode === "image" ? "image/png" : "video/mp4")[0]?.dataUrl
      ? { status: "ok", kind: "media", media: mediaList(data, mode === "image" ? "image/png" : "video/mp4") }
      : { status: "error", kind: "error", message: "Unexpected generate response" }
  }
  if (!record) return { status: "error", kind: "error", message: "Unexpected generate response" }

  if (mode === "transcription") {
    const text = stringField(record, "text") ?? stringField(record, "transcript") ?? stringField(record, "transcription")
    if (text !== undefined) return { status: "ok", kind: "text", text }
  }
  if (mode === "speech") {
    const media = mediaList(record.audio ?? record.audios ?? record.file ?? record, "audio/mpeg")
    if (media.length > 0) return { status: "ok", kind: "media", media }
    const text = stringField(record, "text")
    if (text !== undefined) return { status: "ok", kind: "text", text }
  }
  if (mode === "image") {
    const media = mediaList(record.images ?? record.image ?? record.files ?? record, "image/png")
    if (media.length > 0) return { status: "ok", kind: "media", media }
  }
  if (mode === "video") {
    const status = stringField(record, "status")?.toLowerCase()
    if (status === "error" || status === "failed" || status === "cancelled" || status === "expired") {
      return { status: "error", kind: "error", message: stringField(record, "error") ?? `Video generation ${status}` }
    }
    const blobs = Array.isArray(record.blobs)
      ? record.blobs.flatMap((item) => {
          const blob = objectRecord(item)

          if (!blob) return []
          const blobID = stringField(blob, "id")

          return blobID
            ? [{ mime: stringField(blob, "mime") ?? "video/mp4", url: `/api/experimental/blob/${encodeURIComponent(blobID)}` }]
            : []
        })
      : []
    const media =
      blobs.length > 0
        ? blobs
        : mediaList(record.video ?? record.videos ?? record.file ?? record, "video/mp4")
    const id = stringField(record, "id") ?? stringField(record, "jobID") ?? stringField(record, "videoID")
    const pending = status === "pending" || status === "queued" || status === "running" || status === "processing"
    if (media.length > 0 && !pending) return { status: "ok", kind: "media", media }
    if (id && (pending || status !== "completed" && status !== "succeeded" && status !== "done")) {
      return { status: "pending", id }
    }
    if (media.length > 0) return { status: "ok", kind: "media", media }
  }

  const text = stringField(record, "text")
  if (text !== undefined) return { status: "ok", kind: "text", text }

  return { status: "error", kind: "error", message: "Unexpected generate response" }
}

async function requestPath(
  options: GenerateRequestOptions,
  path: string,
  init: { readonly method: "GET" | "POST"; readonly body?: unknown; readonly query?: Record<string, string> },
): Promise<{ readonly ok: true; readonly value: unknown } | { readonly ok: false; readonly status: number; readonly message: string }> {
  const fetchImpl: Fetch = options.fetch ?? globalThis.fetch
  const target = options.baseUrl
    ? new URL(path, options.baseUrl.endsWith("/") ? options.baseUrl : `${options.baseUrl}/`)
    : new URL(path, "http://local.invalid/")

  if (init.query) {
    for (const [key, value] of Object.entries(init.query)) target.searchParams.set(key, value)
  }
  const headers: Record<string, string> = { accept: "application/json" }
  if (options.password) headers.authorization = `Basic ${btoa(`coderrupee:${options.password}`)}`
  if (init.body !== undefined) headers["content-type"] = "application/json"

  try {
    const response = await fetchImpl(options.baseUrl ? target.href : `${target.pathname}${target.search}`, {
      method: init.method,
      headers,
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
      signal: options.signal,
    })

    if (!response.ok) {
      let body: unknown
      try {
        body = await response.json()
      } catch {
        body = undefined
      }

      return { ok: false, status: response.status, message: errorMessage(body, response.status) }
    }
    const text = await response.text()

    if (!text) return { ok: true, value: undefined }
    try {
      return { ok: true, value: JSON.parse(text) as unknown }
    } catch {
      return { ok: true, value: text }
    }
  } catch (cause) {
    return { ok: false, status: 0, message: cause instanceof Error ? cause.message : String(cause) }
  }
}

async function request(
  options: GenerateRequestOptions,
  paths: string | readonly string[],
  init: { readonly method: "GET" | "POST"; readonly body?: unknown; readonly query?: Record<string, string> },
) {
  const candidates = typeof paths === "string" ? [paths] : paths
  let last: Awaited<ReturnType<typeof requestPath>> | undefined

  for (const path of candidates) {
    last = await requestPath(options, path, init)

    if (last.ok || (last.status !== 404 && last.status !== 405 && last.status !== 501)) return last
  }

  return last ?? { ok: false as const, status: 404, message: "HTTP 404" }
}

function failure(status: number, message: string): GenerateOutcome {
  return { status: "error", kind: classifyGenerateError(status, message), message }
}

function modelField(model: string | undefined) {
  const trimmed = model?.trim()

  if (!trimmed) return {}
  const slash = trimmed.indexOf("/")

  if (slash > 0) {
    return { model: { providerID: trimmed.slice(0, slash), id: trimmed.slice(slash + 1) } }
  }

  return { model: trimmed }
}

export async function generateImage(
  options: GenerateRequestOptions & { readonly prompt: string; readonly model?: string },
): Promise<GenerateOutcome> {
  const response = await request(options, "api/experimental/generate/image", {
    method: "POST",
    body: { prompt: options.prompt, ...modelField(options.model) },
  })

  return response.ok ? parseGenerateOutcome(response.value, "image") : failure(response.status, response.message)
}

export async function generateSpeech(
  options: GenerateRequestOptions & { readonly text: string; readonly model?: string },
): Promise<GenerateOutcome> {
  const model = options.model?.trim()
  const response = await request(options, "api/experimental/generate/speech", {
    method: "POST",
    body: { text: options.text, ...(model ? { model } : {}) },
  })

  return response.ok ? parseGenerateOutcome(response.value, "speech") : failure(response.status, response.message)
}

export async function generateTranscription(
  options: GenerateRequestOptions & {
    readonly audio: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly model?: string
  },
): Promise<GenerateOutcome> {
  const model = options.model?.trim()
  const response = await request(options, "api/experimental/generate/transcription", {
    method: "POST",
    body: { audio: options.audio, ...(model ? { model } : {}) },
  })

  return response.ok ? parseGenerateOutcome(response.value, "transcription") : failure(response.status, response.message)
}

export async function createVideo(
  options: GenerateRequestOptions & { readonly prompt: string; readonly model?: string },
): Promise<GenerateOutcome> {
  const response = await request(
    options,
    ["api/experimental/generate/video", "api/experimental/generate/video.create"],
    {
      method: "POST",
      body: { prompt: options.prompt, ...modelField(options.model) },
    },
  )

  return response.ok ? parseGenerateOutcome(response.value, "video") : failure(response.status, response.message)
}

export async function getVideo(options: GenerateRequestOptions & { readonly id: string }): Promise<GenerateOutcome> {
  const first = await requestPath(options, `api/experimental/generate/video/${encodeURIComponent(options.id)}`, {
    method: "GET",
  })
  const response =
    first.ok || (first.status !== 404 && first.status !== 405 && first.status !== 501)
      ? first
      : await requestPath(options, "api/experimental/generate/video.get", {
          method: "GET",
          query: { id: options.id },
        })

  return response.ok ? parseGenerateOutcome(response.value, "video") : failure(response.status, response.message)
}

/** Creates a video job and polls `video.get` until it finishes or attempts run out. */
export async function generateVideo(
  options: GenerateRequestOptions & {
    readonly prompt: string
    readonly model?: string
    readonly attempts?: number
    readonly intervalMs?: number
  },
): Promise<GenerateOutcome> {
  const created = await createVideo(options)

  if (created.status !== "pending") return created
  const attempts = options.attempts ?? 60
  const interval = options.intervalMs ?? 2000

  for (let attempt = 0; attempt < attempts; attempt++) {
    if (options.signal?.aborted) return { status: "error", kind: "error", message: "Request aborted" }
    if (interval > 0) await new Promise((resolve) => setTimeout(resolve, interval))
    const next = await getVideo({ ...options, id: created.id })

    if (next.status !== "pending") return next
  }

  return { status: "error", kind: "error", message: "Video generation timed out" }
}
