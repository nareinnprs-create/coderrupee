import { createSignal, onCleanup, type Accessor } from "solid-js"

export type VoiceRecorderState = "idle" | "recording" | "saving"

export type VoiceRecorder = {
  state: Accessor<VoiceRecorderState>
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
  /** Called with the `/voice` command to insert once the recording is on the server. */
  onReady: (text: string) => void
  onError: (error: unknown) => void
}): VoiceRecorder {
  const [state, setState] = createSignal<VoiceRecorderState>("idle")
  let recorder: MediaRecorder | undefined
  let stream: MediaStream | undefined
  let chunks: Blob[] = []

  const cleanup = () => {
    stream?.getTracks().forEach((track) => track.stop())
    stream = undefined
    recorder = undefined
    chunks = []
  }

  const fail = (error: unknown) => {
    cleanup()
    setState("idle")
    input.onError(error)
  }

  const finish = () => {
    // A stop event after a failure (which already cleaned up) must not re-report.
    if (state() !== "recording") return

    const mime = recorder?.mimeType ?? "audio/webm"
    const blob = new Blob(chunks, { type: mime })
    cleanup()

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

  const start = () => {
    const mime = recorderMime()

    if (!mime) {
      input.onError(new Error("Recording is not supported in this browser"))

      return
    }

    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((mic) => {
        stream = mic
        chunks = []
        recorder = new MediaRecorder(mic, { mimeType: mime })
        recorder.addEventListener("dataavailable", (event) => {
          if (event.data.size > 0) chunks.push(event.data)
        })
        recorder.addEventListener("error", () => fail(new Error("Recording failed")))
        recorder.addEventListener("stop", finish)
        recorder.start()
        setState("recording")
      })
      .catch(fail)
  }

  const toggle = () => {
    if (state() === "recording") recorder?.stop()
    else if (state() === "idle") start()
  }

  onCleanup(() => recorder?.stop())

  return { state, toggle }
}
