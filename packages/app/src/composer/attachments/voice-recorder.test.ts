import { describe, expect, test } from "bun:test"
import { createRoot } from "solid-js"
import { createVoiceRecorder, extensionFor, recorderMime, voiceCommand, type VoiceRecorder } from "./voice-recorder"

describe("extensionFor", () => {
  test("maps the recorder containers to whisper-readable extensions", () => {
    expect(extensionFor("audio/webm")).toBe("webm")
    expect(extensionFor("audio/webm;codecs=opus")).toBe("webm")
    expect(extensionFor("audio/mp4")).toBe("m4a")
    expect(extensionFor("audio/ogg")).toBe("ogg")
    expect(extensionFor("")).toBe("webm")
  })
})

describe("voiceCommand", () => {
  test("quotes only paths a shell would split", () => {
    expect(voiceCommand("/tmp/voice.webm")).toBe("/voice /tmp/voice.webm")
    expect(voiceCommand("C:\\Users\\me\\my note.webm")).toBe('/voice "C:\\Users\\me\\my note.webm"')
    expect(voiceCommand("/tmp/voice file.webm")).toBe('/voice "/tmp/voice file.webm"')
  })
})

describe("recorderMime", () => {
  test("reports no support where MediaRecorder does not exist", () => {
    // Bun has no MediaRecorder, which is exactly the unsupported-browser path.
    expect(recorderMime()).toBeUndefined()
  })
})

describe("Hex dictation fallback", () => {
  test("falls back to the local recorder and reports cleanly when Hex is absent", async () => {
    const errors: unknown[] = []
    let recorder: VoiceRecorder | undefined

    await new Promise<void>((resolve) => {
      createRoot((dispose) => {
        recorder = createVoiceRecorder({
          save: async () => "/tmp/voice.webm",
          onReady: () => {},
          onError: (error) => {
            errors.push(error)
            dispose()
            resolve()
          },
        })
        recorder.toggle()
      })
    })

    expect(errors).toHaveLength(1)
    expect(recorder?.state()).toBe("idle")
    expect(recorder?.partial()).toBe("")
  })

  test("falls back to the local recorder when Hex is not running", async () => {
    const errors: unknown[] = []

    await new Promise<void>((resolve) => {
      createRoot((dispose) => {
        const recorder = createVoiceRecorder({
          hex: {
            start: async () => ({ ok: false, code: "hex-not-found", message: "Hex is not running" }),
            audio: async () => ({ ok: true }),
            finish: async () => ({ ok: true, text: "" }),
            cancel: async () => {},
            onEvent: () => () => {},
          },
          save: async () => "/tmp/voice.webm",
          onReady: () => {},
          onError: (error) => {
            errors.push(error)
            dispose()
            resolve()
          },
        })
        recorder.toggle()
      })
    })

    expect(errors).toHaveLength(1)
  })
})
