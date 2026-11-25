# Voice input

`coderrupee voice <file>` transcribes an audio file with a **local** [whisper.cpp](https://github.com/ggml-org/whisper.cpp)
CLI. Nothing is bundled and nothing is downloaded: the app runs a binary that is already on the machine.

## Install

1. Build or install whisper.cpp so the `whisper-cli` binary is on `PATH`.
2. Download a ggml model once (for example `ggml-base.bin`) and point the app at it:

```sh
export CODERRUPEE_WHISPER_MODEL=/path/to/ggml-base.bin
```

Optional overrides:

| Variable | Meaning |
| --- | --- |
| `CODERRUPEE_WHISPER_BIN` | Binary to run when `whisper-cli` is not on `PATH`. |

## Use

```sh
coderrupee voice note.m4a                    # uses CODERRUPEE_WHISPER_MODEL
coderrupee voice note.m4a --language hi      # whisper.cpp -l
coderrupee voice note.m4a --model ggml-small.bin
```

The transcript goes to stdout. When no engine resolves, the command exits non-zero and prints the install
instructions above.

In the composer, `/voice <file>` runs the same command and inserts the transcript into the prompt.

## Gap: recording

There is no audio capture in the composer. Record with another tool and pass the file path; the app only
transcribes files that already exist.
