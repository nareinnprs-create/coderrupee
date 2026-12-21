export type HexDiscovery = { url: string; token: string }

export class HexDictationError extends Error {
  readonly code: string | undefined
  readonly status: number | undefined

  constructor(message: string, code?: string, status?: number) {
    super(message)
    this.name = "HexDictationError"
    this.code = code
    this.status = status
  }
}

export type HexStreamEvent =
  | { type: "ready"; partials: boolean }
  | { type: "partial"; text: string }
  | { type: "segment"; text: string }
  | { type: "final"; text: string }
  | { type: "error"; code?: string; message?: string }
  | { type: "cancelled" }

export type HexDictationStartResult = { ok: true; sessionID: string } | { ok: false; code?: string; message?: string }

export type HexDictationTextResult = { ok: true; text: string } | { ok: false; code?: string; message?: string }

export type HexDictationResult = { ok: true } | { ok: false; code?: string; message?: string }

/** Desktop bridge that proxies Hex local API traffic through the main process (which is not subject to CORS). */
export type HexDictationBridge = {
  start(): Promise<HexDictationStartResult>
  audio(sessionID: string, bytes: Uint8Array): Promise<HexDictationResult>
  finish(sessionID: string): Promise<HexDictationTextResult>
  cancel(sessionID: string): Promise<void>
  onEvent(listener: (sessionID: string, event: HexStreamEvent) => void): () => void
}

export function hexHeaders(token: string, streamToken?: string, contentType?: string) {
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` }
  if (streamToken) headers["X-Hex-Stream-Token"] = streamToken
  if (contentType) headers["Content-Type"] = contentType
  return headers
}

export function parseHexStreamEvent(line: string): HexStreamEvent | undefined {
  const trimmed = line.trim()
  if (!trimmed.startsWith("data:")) return
  const raw = trimmed.slice(5).trim()
  if (!raw) return

  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return
  }

  if (!value || typeof value !== "object" || Array.isArray(value)) return
  const record = value as Record<string, unknown>

  if (record.type === "ready") return { type: "ready", partials: record.partials === true }

  if (record.type === "partial") {
    const stable = typeof record.stable === "string" ? record.stable : ""
    const tentative = typeof record.tentative === "string" ? record.tentative : ""

    return { type: "partial", text: `${stable}${tentative}` }
  }

  if (record.type === "segment" && typeof record.text === "string") return { type: "segment", text: record.text }
  if (record.type === "final" && typeof record.text === "string") return { type: "final", text: record.text }

  if (record.type === "error") {
    return {
      type: "error",
      code: typeof record.code === "string" ? record.code : undefined,
      message: typeof record.message === "string" ? record.message : undefined,
    }
  }

  if (record.type === "cancelled") return { type: "cancelled" }
  return
}

export function float32ToBytes(samples: Float32Array) {
  const bytes = new Uint8Array(samples.length * 4)
  const view = new DataView(bytes.buffer)

  for (let index = 0; index < samples.length; index++) {
    view.setFloat32(index * 4, samples[index] ?? 0, true)
  }

  return bytes
}

export function resampleMono(samples: Float32Array, fromRate: number, toRate: number) {
  if (fromRate === toRate || samples.length === 0) return samples
  const ratio = fromRate / toRate
  const length = Math.max(1, Math.round(samples.length / ratio))
  const out = new Float32Array(length)

  for (let index = 0; index < length; index++) {
    const position = index * ratio
    const at = Math.floor(position)
    const next = Math.min(samples.length - 1, at + 1)
    const fraction = position - at
    out[index] = (samples[at] ?? 0) * (1 - fraction) + (samples[next] ?? 0) * fraction
  }

  return out
}

export function hexResponseError(status: number, body: string) {
  try {
    const value: unknown = JSON.parse(body)

    if (value && typeof value === "object" && !Array.isArray(value)) {
      const record = value as Record<string, unknown>
      const code = typeof record.code === "string" ? record.code : undefined
      const message = typeof record.message === "string" ? record.message : undefined

      return new HexDictationError(message ?? code ?? `Hex request failed (${status})`, code, status)
    }
  } catch {}

  return new HexDictationError(`Hex request failed (${status})`, undefined, status)
}

export type HexDictationSession = {
  pushAudio(samples: Float32Array): void
  finish(): Promise<string>
  cancel(): Promise<void>
}

export async function startHexDictation(input: {
  bridge: HexDictationBridge
  onPartial?: (text: string) => void
  onError?: (error: unknown) => void
}): Promise<HexDictationSession> {
  const started = await input.bridge.start()

  if (!started.ok) {
    throw new HexDictationError(started.message ?? started.code ?? "Hex dictation is unavailable", started.code)
  }

  const sessionID = started.sessionID
  let partialText = ""
  let segments: string[] = []
  let finalText = ""
  let failed: unknown
  let finished = false
  let cancelled = false
  let audioQueue: Promise<void> = Promise.resolve()

  const combined = () => {
    const parts = [...segments]
    const partial = partialText.trim()
    if (partial) parts.push(partial)

    return parts.join(" ").replace(/\s+/g, " ").trim()
  }

  const handleEvent = (event: HexStreamEvent) => {
    if (event.type === "partial") {
      partialText = event.text
      input.onPartial?.(combined())

      return
    }

    if (event.type === "segment") {
      if (event.text.trim()) segments.push(event.text.trim())
      partialText = ""
      input.onPartial?.(combined())

      return
    }

    if (event.type === "final") {
      finalText = event.text

      return
    }

    if (event.type === "error") {
      failed = new HexDictationError(event.message ?? event.code ?? "Hex transcription failed", event.code)
      input.onError?.(failed)

      return
    }

    if (event.type === "cancelled") failed = new HexDictationError("Hex transcription cancelled", "cancelled")
  }

  const stopListening = input.bridge.onEvent((id, event) => {
    if (id !== sessionID || finished || cancelled) return
    handleEvent(event)
  })

  const pushAudio = (samples: Float32Array) => {
    if (finished || failed || cancelled) return
    const bytes = float32ToBytes(samples)

    audioQueue = audioQueue
      .then(async () => {
        if (failed || cancelled) return
        const result = await input.bridge.audio(sessionID, bytes)

        if (result.ok) return
        const error = new HexDictationError(result.message ?? result.code ?? "Hex audio failed", result.code)
        failed = error
        input.onError?.(error)
      })
      .catch((error) => {
        if (failed || cancelled) return
        failed = error
        input.onError?.(error)
      })
  }

  return {
    pushAudio,
    async finish() {
      if (finished) return finalText || combined()
      finished = true
      await audioQueue.catch(() => undefined)

      if (failed) {
        stopListening()

        throw failed
      }

      const result = await input.bridge.finish(sessionID).finally(stopListening)
      if (!result.ok) {
        throw new HexDictationError(result.message ?? result.code ?? "Hex finish failed", result.code)
      }

      return (result.text || finalText || combined()).trim()
    },
    async cancel() {
      if (finished) return
      finished = true
      cancelled = true
      stopListening()
      await input.bridge.cancel(sessionID).catch(() => undefined)
    },
  }
}

export type HexAudioCapture = { stop: () => void }

export function isMediaError(error: unknown) {
  if (!error || typeof error !== "object" || !("name" in error)) return false
  const name = (error as { name?: unknown }).name

  return name === "NotAllowedError" || name === "NotFoundError" || name === "NotReadableError"
}

export async function captureHexAudio(input: {
  onSamples: (samples: Float32Array) => void
  onError?: (error: unknown) => void
}): Promise<HexAudioCapture> {
  const media = navigator.mediaDevices

  if (!media?.getUserMedia) throw new HexDictationError("Microphone access is unavailable", "microphone")
  const stream = await media.getUserMedia({ audio: true })
  const AudioContextCtor =
    window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext

  if (!AudioContextCtor) {
    stream.getTracks().forEach((track) => track.stop())
    throw new HexDictationError("Audio capture is unavailable", "audio-context")
  }

  const context = new AudioContextCtor()
  if (typeof context.createScriptProcessor !== "function") {
    stream.getTracks().forEach((track) => track.stop())
    void context.close().catch(() => undefined)
    throw new HexDictationError("Audio capture is unavailable", "audio-context")
  }

  const source = context.createMediaStreamSource(stream)
  const processor = context.createScriptProcessor(4096, 1, 1)
  const silence = context.createGain()
  silence.gain.value = 0
  let stopped = false

  const stop = () => {
    if (stopped) return
    stopped = true
    processor.onaudioprocess = null
    try {
      source.disconnect()
    } catch {}
    try {
      processor.disconnect()
    } catch {}
    try {
      silence.disconnect()
    } catch {}
    stream.getTracks().forEach((track) => track.stop())
    void context.close().catch(() => undefined)
  }

  processor.onaudioprocess = (event) => {
    if (stopped) return
    const channel = event.inputBuffer.getChannelData(0)
    input.onSamples(resampleMono(channel, context.sampleRate, 16_000).slice())
  }

  source.connect(processor)
  processor.connect(silence)
  silence.connect(context.destination)

  try {
    await context.resume().catch(() => undefined)
  } catch (error) {
    stop()
    input.onError?.(error)
    throw error
  }

  return { stop }
}
