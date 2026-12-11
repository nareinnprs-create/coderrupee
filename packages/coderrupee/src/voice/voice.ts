export * as Voice from "./voice"

import path from "path"

export type TranscribeInput = {
  file: string
  model: string
  /** BCP-47/ISO code, or "auto" to let Whisper detect the language. */
  language?: string
  /** Binary override; defaults to `CODERRUPEE_WHISPER_BIN`, then `whisper-cli` on PATH. */
  bin?: string
}

export type Transcript = {
  text: string
  language?: string
}

// whisper.cpp writes `<file>.txt` next to the input when run with -otxt.
export function transcribeCommand(input: TranscribeInput) {
  return [
    input.bin ?? process.env.CODERRUPEE_WHISPER_BIN ?? "whisper-cli",
    "-m",
    input.model,
    "-f",
    path.resolve(input.file),
    "-otxt",
    "-l",
    input.language && input.language !== "auto" ? input.language : "auto",
  ]
}

export type TtsProvider = {
  name: string
  voices: string[]
  speak(input: { text: string; language?: string; voice?: string; out?: string }): Promise<void>
}

// Local, offline defaults per platform; cloud providers can be registered by plugins.
const macosSay: TtsProvider = {
  name: "say",
  voices: [],
  async speak(input) {
    await Bun.spawn([
      "say",
      ...(input.voice ? ["-v", input.voice] : []),
      ...(input.out ? ["-o", input.out] : []),
      input.text,
    ]).exited
  },
}

const windowsSapi: TtsProvider = {
  name: "sapi",
  voices: [],
  async speak(input) {
    const ps = `Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; ${
      input.out ? `$s.SetOutputToWaveFile('${input.out}'); ` : ""
    }$s.Speak('${input.text.replaceAll("'", "''")}'); $s.Dispose()`
    await Bun.spawn(["powershell", "-NoProfile", "-Command", ps]).exited
  },
}

const espeakNg: TtsProvider = {
  name: "espeak",
  voices: [],
  async speak(input) {
    await Bun.spawn([
      "espeak-ng",
      ...(input.language ? ["-v", input.language] : []),
      ...(input.out ? ["-w", input.out] : []),
      input.text,
    ]).exited
  },
}

export const providers: Record<string, TtsProvider> = {
  say: macosSay,
  sapi: windowsSapi,
  espeak: espeakNg,
}

export function defaultProvider(): TtsProvider | undefined {
  if (process.platform === "darwin") return macosSay
  if (process.platform === "win32") return windowsSapi
  return espeakNg
}
