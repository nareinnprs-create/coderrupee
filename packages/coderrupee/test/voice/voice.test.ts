import { describe, expect, test } from "bun:test"
import { Voice } from "@/voice/voice"

describe("whisper transcribe command", () => {
  test("passes an explicit language through", () => {
    const command = Voice.transcribeCommand({ file: "clip.wav", model: "m.bin", language: "hi-IN" })
    expect(command.join(" ")).toContain("-l hi-IN")
    expect(command.join(" ")).toContain("-m m.bin")
  })

  test("auto lets whisper detect the language", () => {
    const command = Voice.transcribeCommand({ file: "clip.wav", model: "m.bin", language: "auto" })
    expect(command.join(" ")).toContain("-l auto")
  })

  test("defaults to auto detection without a language flag", () => {
    const command = Voice.transcribeCommand({ file: "clip.wav", model: "m.bin" })
    expect(command.join(" ")).toContain("-l auto")
  })
})

describe("tts providers", () => {
  test("a platform default provider always exists", () => {
    expect(Voice.defaultProvider()).toBeDefined()
  })

  test("named providers resolve; unknown ones do not", () => {
    expect(Voice.providers["espeak"]).toBeDefined()
    expect(Voice.providers["nope"]).toBeUndefined()
  })
})
