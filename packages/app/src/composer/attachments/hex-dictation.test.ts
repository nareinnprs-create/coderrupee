import { describe, expect, test } from "bun:test"
import {
  float32ToBytes,
  hexHeaders,
  hexResponseError,
  parseHexStreamEvent,
  resampleMono,
  startHexDictation,
} from "./hex-dictation"

describe("Hex dictation protocol", () => {
  test("builds authenticated headers with optional stream token and content type", () => {
    expect(hexHeaders("hex_token")).toEqual({ Authorization: "Bearer hex_token" })
    expect(hexHeaders("hex_token", "hex_stream", "application/octet-stream")).toEqual({
      Authorization: "Bearer hex_token",
      "X-Hex-Stream-Token": "hex_stream",
      "Content-Type": "application/octet-stream",
    })
  })

  test("parses stream events and joins stable and tentative partial text", () => {
    expect(parseHexStreamEvent('data: {"type":"ready","partials":true}')).toEqual({ type: "ready", partials: true })
    expect(parseHexStreamEvent('data: {"type":"partial","stable":"so the plan for","tentative":" today"}')).toEqual({
      type: "partial",
      text: "so the plan for today",
    })
    expect(parseHexStreamEvent('data: {"type":"segment","text":"A window."}')).toEqual({
      type: "segment",
      text: "A window.",
    })
    expect(parseHexStreamEvent('data: {"type":"final","text":"Done."}')).toEqual({ type: "final", text: "Done." })
    expect(parseHexStreamEvent('data: {"type":"error","code":"model-not-loaded","message":"No model"}')).toEqual({
      type: "error",
      code: "model-not-loaded",
      message: "No model",
    })
    expect(parseHexStreamEvent('data: {"type":"cancelled"}')).toEqual({ type: "cancelled" })
  })

  test("ignores comments, blank lines and malformed payloads", () => {
    expect(parseHexStreamEvent(": keep-alive")).toBeUndefined()
    expect(parseHexStreamEvent("")).toBeUndefined()
    expect(parseHexStreamEvent("data: not-json")).toBeUndefined()
    expect(parseHexStreamEvent('data: {"type":"unknown"}')).toBeUndefined()
    expect(parseHexStreamEvent("data: []")).toBeUndefined()
  })

  test("converts float samples to little-endian f32le bytes", () => {
    const bytes = float32ToBytes(Float32Array.of(0.5, -0.25))
    expect(bytes.byteLength).toBe(8)
    const view = new DataView(bytes.buffer)
    expect(view.getFloat32(0, true)).toBe(0.5)
    expect(view.getFloat32(4, true)).toBe(-0.25)
  })

  test("resamples mono audio to 16 kHz", () => {
    const input = Float32Array.of(0, 1, 0, -1)
    expect(resampleMono(input, 16_000, 16_000)).toBe(input)
    const down = resampleMono(input, 32_000, 16_000)
    expect(down.length).toBe(2)
    expect(down[0]).toBeCloseTo(0)
    expect(down[1]).toBeCloseTo(0)
  })

  test("parses Hex error responses", () => {
    const error = hexResponseError(503, JSON.stringify({ code: "model-not-loaded", message: "Load a model" }))
    expect(error.name).toBe("HexDictationError")
    expect(error.code).toBe("model-not-loaded")
    expect(error.status).toBe(503)
    expect(error.message).toBe("Load a model")
    expect(hexResponseError(500, "").message).toBe("Hex request failed (500)")
  })

  test("streams partial text, pushes audio, and finishes with the final transcript", async () => {
    const partials: string[] = []
    const audio: Uint8Array[] = []
    let listener: ((sessionID: string, event: import("./hex-dictation").HexStreamEvent) => void) | undefined
    let finished = false

    const bridge: import("./hex-dictation").HexDictationBridge = {
      start: async () => ({ ok: true, sessionID: "s1" }),
      audio: async (_sessionID, bytes) => {
        audio.push(bytes)
        return { ok: true }
      },
      finish: async () => {
        finished = true
        return { ok: true, text: "hello world." }
      },
      cancel: async () => {},
      onEvent: (cb) => {
        listener = cb
        return () => {
          listener = undefined
        }
      },
    }

    const session = await startHexDictation({ bridge, onPartial: (text) => partials.push(text) })
    listener?.("s1", { type: "partial", text: "hello world" })
    listener?.("s1", { type: "segment", text: "hello world." })
    session.pushAudio(Float32Array.of(0.25))
    const text = await session.finish()

    expect(text).toBe("hello world.")
    expect(finished).toBe(true)
    expect(partials).toEqual(["hello world", "hello world."])
    expect(audio).toHaveLength(1)
    expect(audio[0]?.byteLength).toBe(4)
    expect(listener).toBeUndefined()
  })

  test("fails clearly when Hex cannot create a stream", async () => {
    const bridge: import("./hex-dictation").HexDictationBridge = {
      start: async () => ({ ok: false, code: "model-not-loaded", message: "Load a model" }),
      audio: async () => ({ ok: true }),
      finish: async () => ({ ok: true, text: "" }),
      cancel: async () => {},
      onEvent: () => () => {},
    }

    await expect(startHexDictation({ bridge })).rejects.toMatchObject({
      name: "HexDictationError",
      code: "model-not-loaded",
      message: "Load a model",
    })
  })
})
