import os from "os"
import path from "path"
import { Effect, Schema } from "effect"
import { which } from "@coderrupee/core/util/which"
import { errorMessage } from "@/util/error"

/** The local whisper.cpp invocation: the binary plus any arguments it needs before the whisper flags. */
export type Engine = {
  command: string
  args: string[]
}

export class VoiceError extends Schema.TaggedError<VoiceError>()("VoiceError", {
  message: Schema.String,
}) {}

export const missingEngineMessage = [
  "No local Whisper engine found.",
  "Install whisper.cpp so `whisper-cli` is on PATH, or set CODERRUPEE_WHISPER_BIN to the binary,",
  "and set CODERRUPEE_WHISPER_MODEL to a ggml model file. Nothing is downloaded automatically.",
].join(" ")

/**
 * Resolves the whisper.cpp CLI. Precedence: the explicit option, then CODERRUPEE_WHISPER_BIN,
 * then `whisper-cli` on PATH. The explicit option and the env var are trusted as given, so a
 * path can point outside PATH.
 */
export function resolve(input: { bin?: string; env?: NodeJS.ProcessEnv } = {}): Engine | undefined {
  const env = input.env ?? process.env
  const command = input.bin ?? env.CODERRUPEE_WHISPER_BIN ?? which("whisper-cli", env) ?? undefined
  if (!command) return undefined
  return { command, args: [] }
}

/**
 * Runs whisper.cpp on one file and returns the trimmed transcript. `-otxt` writes `<of>.txt`
 * next to the temp prefix, which we read and remove; the audio file itself is only read.
 */
export function transcribe(input: {
  file: string
  language?: string
  model?: string
  command: Engine
}): Effect.Effect<string, VoiceError> {
  return Effect.gen(function* () {
    if (!(yield* Effect.promise(() => Bun.file(input.file).exists())))
      return yield* new VoiceError({ message: `Audio file not found: ${input.file}` })

    const out = path.join(os.tmpdir(), `coderrupee-voice-${crypto.randomUUID()}`)
    const result = yield* Effect.tryPromise({
      try: async () => {
        const proc = Bun.spawn(
          [
            input.command.command,
            ...input.command.args,
            ...(input.model ? ["-m", input.model] : []),
            "-f",
            input.file,
            "-nt",
            "-otxt",
            "-of",
            out,
            ...(input.language ? ["-l", input.language] : []),
          ],
          { stdin: "ignore", stdout: "pipe", stderr: "pipe" },
        )
        const [stderr] = await Promise.all([new Response(proc.stderr).text(), new Response(proc.stdout).text()])
        return { code: await proc.exited, stderr }
      },
      catch: (error) => new VoiceError({ message: `Could not run ${input.command.command}: ${errorMessage(error)}` }),
    })

    const transcript = yield* Effect.promise(() => readAndRemove(`${out}.txt`))
    if (result.code !== 0)
      return yield* new VoiceError({
        message: `whisper failed (exit ${result.code}): ${result.stderr.trim() || "no output"}`,
      })
    if (!transcript.trim())
      return yield* new VoiceError({ message: `whisper produced an empty transcript for ${input.file}` })
    return transcript.trim()
  })
}

async function readAndRemove(file: string) {
  if (!(await Bun.file(file).exists())) return ""
  const text = await Bun.file(file).text()
  await Bun.file(file).delete()
  return text
}

export * as Voice from "./voice"
