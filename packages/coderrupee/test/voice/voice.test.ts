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

  test("runs CODERRUPEE_WHISPER_BIN when no binary is given", () => {
    const previous = process.env.CODERRUPEE_WHISPER_BIN
    process.env.CODERRUPEE_WHISPER_BIN = "C:/tools/whisper-cli.exe"
    try {
      expect(Voice.transcribeCommand({ file: "clip.wav", model: "m.bin" })[0]).toBe("C:/tools/whisper-cli.exe")
    } finally {
      if (previous === undefined) delete process.env.CODERRUPEE_WHISPER_BIN
      else process.env.CODERRUPEE_WHISPER_BIN = previous
    }
  })

  test("an explicit binary wins over the environment", () => {
    const previous = process.env.CODERRUPEE_WHISPER_BIN
    process.env.CODERRUPEE_WHISPER_BIN = "C:/tools/env.exe"
    try {
      expect(Voice.transcribeCommand({ file: "clip.wav", model: "m.bin", bin: "custom-cli" })[0]).toBe("custom-cli")
    } finally {
      if (previous === undefined) delete process.env.CODERRUPEE_WHISPER_BIN
      else process.env.CODERRUPEE_WHISPER_BIN = previous
    }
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
