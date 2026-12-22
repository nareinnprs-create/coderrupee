import type { Argv } from "yargs"
import { Effect } from "effect"
import fs from "fs/promises"
import path from "path"
import { Process } from "@/util/process"
import { UI } from "../ui"
import { cmd } from "./cmd"
import { CliError, effectCmd, fail } from "../effect-cmd"
import { Voice } from "@/voice/voice"

const transcribeArgs = (yargs: Argv) =>
  yargs
    .positional("file", { type: "string", demandOption: true, describe: "wav/opus/mp3 input file" })
    .option("model", {
      type: "string",
      default: process.env.CODERRUPEE_WHISPER_MODEL ?? "models/ggml-base.bin",
      describe: "whisper.cpp ggml model path",
    })
    .option("language", { type: "string", default: "auto", describe: "ISO language code, or auto to detect" })

const transcribe = Effect.fn("Cli.transcribe")(function* (args: {
  file: string
  model: string
  language: string
}) {
  if (!(yield* Effect.promise(() => fs.access(args.file).then(() => true, () => false)))) {
    return yield* fail(`file not found: ${args.file}`)
  }
  if (!(yield* Effect.promise(() => fs.access(args.model).then(() => true, () => false)))) {
    return yield* fail(
      `whisper model not found: ${args.model}. Download a whisper.cpp ggml model and pass --model, or set CODERRUPEE_WHISPER_MODEL.`,
    )
  }
  const command = Voice.transcribeCommand(args)
  const code = yield* Effect.promise(() =>
    Process.spawn(command, { stdout: "inherit", stderr: "inherit" }).exited.catch(() => -1),
  )
  if (code === -1) {
    return yield* fail(
      `${command[0]} could not be run. Install whisper.cpp so whisper-cli is on PATH, or set CODERRUPEE_WHISPER_BIN to the binary.`,
    )
  }
  if (code !== 0) return yield* fail(`whisper-cli exited with code ${code}`)
  const output = yield* Effect.promise(() =>
    fs.readFile(`${path.resolve(args.file)}.txt`, "utf8").catch(() => ""),
  )
  UI.println(output.trim() || "transcription written next to the input file")
})

export const TranscribeCommand = effectCmd({
  command: "transcribe <file>",
  describe: "transcribe an audio file with a local whisper.cpp CLI (~99 languages)",
  instance: false,
  builder: transcribeArgs,
  handler: transcribe,
})

// The composer's `/voice <file>` template and the README call `coderrupee voice <file>` directly.
const DefaultTranscribeCommand = effectCmd({
  command: "$0 <file>",
  describe: false,
  instance: false,
  builder: transcribeArgs,
  handler: transcribe,
})

export const SayCommand = effectCmd({
  command: "say <text..>",
  describe: "speak text aloud with a TTS provider (say/sapi/espeak, cloud via plugins)",
  instance: false,
  builder: (yargs: Argv) =>
    yargs
      .positional("text", { type: "string", array: true, demandOption: true })
      .option("language", { type: "string", describe: "BCP-47 language hint, e.g. hi-IN" })
      .option("provider", { type: "string", describe: "override the platform default provider" })
      .option("voice", { type: "string", describe: "provider-specific voice name" })
      .option("out", { type: "string", describe: "write audio to this file instead of speaking" }),
  handler: Effect.fn("Cli.say")(function* (args: {
    text: string[]
    language?: string
    provider?: string
    voice?: string
    out?: string
  }) {
    const provider = args.provider ? Voice.providers[args.provider] : Voice.defaultProvider()
    if (!provider) return yield* fail(`unknown provider "${args.provider}". Available: ${Object.keys(Voice.providers).join(", ")}`)
    yield* Effect.tryPromise({
      try: () => provider.speak({ text: args.text.join(" "), language: args.language, voice: args.voice, out: args.out }),
      catch: (error) =>
        new CliError({
          message: `${provider.name} could not speak: ${error instanceof Error ? error.message : String(error)}`,
        }),
    })
  }),
})

export const VoiceCommand = cmd({
  command: "voice",
  describe: "multilingual voice input and output",
  builder: (yargs: Argv) => yargs.command(TranscribeCommand).command(SayCommand).command(DefaultTranscribeCommand),
  async handler() {},
})
