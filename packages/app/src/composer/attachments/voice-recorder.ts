import { createSignal, onCleanup, type Accessor } from "solid-js"
import {
  captureHexAudio,
  isMediaError,
  startHexDictation,
  type HexAudioCapture,
  type HexDictationBridge,
  type HexDictationSession,
} from "./hex-dictation"

export type VoiceRecorderState = "idle" | "starting" | "recording" | "saving"

export type VoiceRecorder = {
  state: Accessor<VoiceRecorderState>
  /** Live partial transcript from Hex while dictating; empty otherwise. */
  partial: Accessor<string>
  toggle: () => void
}

// MediaRecorder's container depends on the browser: Chromium records webm, Safari records mp4.
const MIME_CANDIDATES = ["audio/webm", "audio/mp4"] as const

export function recorderMime() {
  return typeof MediaRecorder === "undefined" ? undefined : MIME_CANDIDATES.find((mime) => MediaRecorder.isTypeSupported(mime))
}

export function extensionFor(mime: string) {
  return mime === "audio/mp4" ? "m4a" : mime === "audio/ogg" ? "ogg" : "webm"
}

/** The `/voice` command's `$ARGUMENTS` reach a shell, so a path with spaces needs quotes. */
export function voiceCommand(path: string) {
  return /\s/.test(path) ? `/voice "${path}"` : `/voice ${path}`
}

export function createVoiceRecorder(input: {
  save: (blob: Blob, filename: string) => Promise<string>
  /** Called with the `/voice` command (local recorder) or the transcript (Hex dictation) to insert. */
  onReady: (text: string) => void
  onError: (error: unknown) => void
  /** Hex dictation bridge, when the desktop shell can provide it. */
  hex?: HexDictationBridge
}): VoiceRecorder {
  const [state, setState] = createSignal<VoiceRecorderState>("idle")
  const [partial, setPartial] = createSignal("")
  let recorder: MediaRecorder | undefined
  let stream: MediaStream | undefined
  let chunks: Blob[] = []
  let hex: { session: HexDictationSession; capture?: HexAudioCapture } | undefined
  let disposed = false

  const cleanupLocal = () => {
    stream?.getTracks().forEach((track) => track.stop())
    stream = undefined
    recorder = undefined
    chunks = []
  }

  const stopHex = (cancel: boolean) => {
    const active = hex
    hex = undefined
    if (!active) return

    active.capture?.stop()
    if (cancel) void active.session.cancel().catch(() => undefined)
  }

  const fail = (error: unknown) => {
    cleanupLocal()
    stopHex(true)
    setPartial("")
    setState("idle")
    input.onError(error)
  }

  const finishLocal = () => {
    // A stop event after a failure (which already cleaned up) must not re-report.
    if (state() !== "recording") return

    const mime = recorder?.mimeType ?? "audio/webm"
    const blob = new Blob(chunks, { type: mime })
    cleanupLocal()

    if (blob.size === 0) {
      input.onError(new Error("Recording was empty"))

      return
    }

    setState("saving")
    input
      .save(blob, `voice.${extensionFor(mime)}`)
      .then((path) => {
        setState("idle")
        input.onReady(voiceCommand(path))
      })
      .catch(fail)
  }

  const startLocal = () => {
    const mime = recorderMime()

    if (!mime) {
      fail(new Error("Recording is not supported in this browser"))

      return
    }

    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((mic) => {
        if (disposed) {
          mic.getTracks().forEach((track) => track.stop())

          return
        }
        stream = mic
        chunks = []
        recorder = new MediaRecorder(mic, { mimeType: mime })
        recorder.addEventListener("dataavailable", (event) => {
          if (event.data.size > 0) chunks.push(event.data)
        })
        recorder.addEventListener("error", () => fail(new Error("Recording failed")))
        recorder.addEventListener("stop", finishLocal)
        recorder.start()
        setState("recording")
      })
      .catch(fail)
  }

  const startHex = async (bridge: HexDictationBridge) => {
    const session = await startHexDictation({
      bridge,
      onPartial: (text) => {
        if (!disposed && hex?.session === session) setPartial(text)
      },
      onError: (error) => {
        if (!disposed && hex?.session === session) fail(error)
      },
    })
    hex = { session }

    try {
      const capture = await captureHexAudio({
        onSamples: (samples) => session.pushAudio(samples),
        onError: (error) => {
          if (!disposed && hex?.session === session) fail(error)
        },
      })
      if (disposed) {
        capture.stop()
        void session.cancel().catch(() => undefined)

        return
      }
      hex = { session, capture }
      setState("recording")
    } catch (error) {
      stopHex(true)
      throw error
    }
  }

  const start = () => {
    if (state() !== "idle") return
    setPartial("")
    setState("starting")

    void (async () => {
      if (input.hex) {
        try {
          await startHex(input.hex)

          return
        } catch (error) {
          if (isMediaError(error)) throw error
          // Hex is absent, busy or has no model: fall back to the local recorder.
        }
      }

      if (!disposed) startLocal()
    })().catch(fail)
  }

  const stop = () => {
    const active = hex

    if (active) {
      hex = undefined
      active.capture?.stop()
      setState("saving")
      void active.session.finish().then(
        (text) => {
          setPartial("")
          setState("idle")
          if (text.trim()) input.onReady(text.trim())
        },
        (error) => {
          setPartial("")
          setState("idle")
          input.onError(error)
        },
      )

      return
    }

    if (state() === "recording") recorder?.stop()
  }

  const toggle = () => {
    if (state() === "recording") stop()
    else if (state() === "idle") start()
  }

  onCleanup(() => {
    disposed = true
    cleanupLocal()
    stopHex(true)
  })

  return { state, partial, toggle }
}
