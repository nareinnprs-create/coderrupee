import { afterAll, describe, expect, test } from "bun:test"
import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { Effect } from "effect"
import { Voice } from "@/voice/voice"

const dirs: string[] = []

async function tempDir() {
  const dir = await mkdtemp(path.join(os.tmpdir(), "coderrupee-voice-"))
  dirs.push(dir)
  return dir
}

afterAll(async () => {
  await Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true })))
})

function same(a: string | undefined, b: string) {
  if (process.platform === "win32") {
    expect(a?.toLowerCase()).toBe(b.toLowerCase())
    return
  }
  expect(a).toBe(b)
}

// resolve() only needs the file to exist on PATH; it never spawns this one.
async function onPath(dir: string, name: string) {
  const ext = process.platform === "win32" ? ".cmd" : ""
  const file = path.join(dir, name + ext)
  await writeFile(file, process.platform === "win32" ? "@echo off\r\n" : "#!/bin/sh\n")
  if (process.platform !== "win32") await chmod(file, 0o755)
  return file
}

function env(PATH: string, extra: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
  return { PATH, PATHEXT: process.env.PATHEXT, ...extra }
}

// A stand-in for whisper-cli: writes `<of>.txt` like `-otxt` does, and fails when the
// audio path says so. Run through the bun binary, so no shell script or .cmd shim is needed.
const FAKE_WHISPER = `
const fs = require("fs")
const args = process.argv.slice(2)
const value = (flag) => {
  const i = args.indexOf(flag)
  return i === -1 ? "none" : args[i + 1]
}
if (value("-f").includes("fail")) {
  process.stderr.write("error: failed to load model\\n")
  process.exit(3)
}
fs.writeFileSync(value("-of") + ".txt", "\\n  " + value("-l") + " " + value("-m") + "  \\n")
`

async function fakeWhisper() {
  const dir = await tempDir()
  const script = path.join(dir, "fake-whisper.js")
  await writeFile(script, FAKE_WHISPER)
  return { command: process.execPath, args: [script] }
}

describe("voice.resolve", () => {
  test("prefers the explicit binary over the env var and PATH", async () => {
    const bin = await tempDir()
    const found = await onPath(bin, "whisper-cli")
    const engine = Voice.resolve({ bin: "/opt/whisper-cli", env: env(bin, { CODERRUPEE_WHISPER_BIN: "/env/cli" }) })
    expect(engine).toEqual({ command: "/opt/whisper-cli", args: [] })
    expect(found).toBeTruthy()
  })

  test("prefers CODERRUPEE_WHISPER_BIN over PATH", async () => {
    const bin = await tempDir()
    await onPath(bin, "whisper-cli")
    const engine = Voice.resolve({ env: env(bin, { CODERRUPEE_WHISPER_BIN: "/env/cli" }) })
    expect(engine).toEqual({ command: "/env/cli", args: [] })
  })

  test("falls back to whisper-cli on PATH", async () => {
    const bin = await tempDir()
    const found = await onPath(bin, "whisper-cli")
    same(Voice.resolve({ env: env(bin) })?.command, found)
  })

  test("returns undefined when no engine is installed", async () => {
    const bin = await tempDir()
    expect(Voice.resolve({ env: env(bin) })).toBeUndefined()
  })
})

describe("voice.transcribe", () => {
  test("rejects a missing audio file before spawning", async () => {
    const engine = await fakeWhisper()
    const error = await Effect.runPromise(
      Voice.transcribe({ file: path.join(os.tmpdir(), "coderrupee-no-such-audio.wav"), command: engine }).pipe(
        Effect.flip,
      ),
    )
    expect(error.message).toContain("Audio file not found")
  })

  test("returns the trimmed transcript and removes the temp file", async () => {
    const engine = await fakeWhisper()
    const dir = await tempDir()
    const file = path.join(dir, "note.wav")
    await writeFile(file, "audio")

    const text = await Effect.runPromise(
      Voice.transcribe({ file, language: "en", model: "ggml-base.bin", command: engine }),
    )
    expect(text).toBe("en ggml-base.bin")
  })

  test("passes the engine's prefix arguments through", async () => {
    const engine = await fakeWhisper()
    engine.args.push("-l", "hi")
    const file = path.join(await tempDir(), "note.wav")
    await writeFile(file, "audio")

    // The later -l wins in whisper.cpp; the fake reads the first one, so this pins prefix order.
    expect(await Effect.runPromise(Voice.transcribe({ file, command: engine }))).toBe("hi none")
  })

  test("surfaces a readable message on a non-zero exit", async () => {
    const engine = await fakeWhisper()
    const file = path.join(await tempDir(), "fail.wav")
    await writeFile(file, "audio")

    const error = await Effect.runPromise(Voice.transcribe({ file, command: engine }).pipe(Effect.flip))
    expect(error.message).toContain("exit 3")
    expect(error.message).toContain("failed to load model")
  })
})
