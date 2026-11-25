import { Effect } from "effect"
import { effectCmd, fail } from "../effect-cmd"
import { Voice } from "@/voice/voice"

export const VoiceCommand = effectCmd({
  command: "voice <file>",
  describe: "transcribe an audio file with a local whisper.cpp CLI",
  instance: false,
  builder: (yargs) =>
    yargs
      .positional("file", { type: "string", describe: "audio file to transcribe" })
      .option("language", { type: "string", describe: "spoken language code (whisper.cpp -l), e.g. en or hi" })
      .option("model", {
        type: "string",
        describe: "ggml model file (whisper.cpp -m); defaults to CODERRUPEE_WHISPER_MODEL",
      }),
  handler: Effect.fn("Cli.voice")(function* (args) {
    const engine = Voice.resolve()
    if (!engine) return yield* fail(Voice.missingEngineMessage)

    const text = yield* Voice.transcribe({
      file: args.file,
      language: args.language,
      model: args.model ?? process.env.CODERRUPEE_WHISPER_MODEL,
      command: engine,
    }).pipe(Effect.catchTag("VoiceError", (error) => fail(error.message)))

    // stdout, not stderr: the /voice command template substitutes this output into the prompt.
    process.stdout.write(text + "\n")
  }),
})
