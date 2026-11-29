import { describe, expect, test } from "bun:test"
import { extensionFor, recorderMime, voiceCommand } from "./voice-recorder"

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
