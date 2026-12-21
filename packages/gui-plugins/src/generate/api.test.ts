import { describe, expect, test } from "bun:test"
import {
  classifyGenerateError,
  createVideo,
  generateImage,
  generateSpeech,
  generateTranscription,
  generateVideo,
  getVideo,
  parseGenerateOutcome,
} from "./api"

/* oxlint-disable anti-slop/require-safety-comment-for-type-assertion, anti-slop/no-chained-type-assertions, typescript-eslint/no-unsafe-type-assertion -- minimal fetch fixtures */

describe("generate API", () => {
  test("classifies provider-missing and missing-endpoint errors", () => {
    expect(classifyGenerateError(400, "No model provider configured")).toBe("provider-missing")
    expect(classifyGenerateError(503, "No API key for provider")).toBe("provider-missing")
    expect(classifyGenerateError(404, "Not Found")).toBe("unsupported")
    expect(classifyGenerateError(404, "Model not found")).toBe("provider-missing")
    expect(classifyGenerateError(422, "Invalid prompt")).toBe("error")
  })

  test("normalizes image, speech, transcription and video responses", () => {
    expect(parseGenerateOutcome({ data: { images: [{ data: "UE5H", mime: "image/png" }] } }, "image")).toEqual({
      status: "ok",
      kind: "media",
      media: [{ mime: "image/png", dataUrl: "data:image/png;base64,UE5H" }],
    })
    expect(parseGenerateOutcome({ data: { audio: { base64: "QUJD", mime: "audio/mpeg" } } }, "speech")).toEqual({
      status: "ok",
      kind: "media",
      media: [{ mime: "audio/mpeg", dataUrl: "data:audio/mpeg;base64,QUJD" }],
    })
    expect(parseGenerateOutcome({ data: { text: "hello world" } }, "transcription")).toEqual({
      status: "ok",
      kind: "text",
      text: "hello world",
    })
    expect(parseGenerateOutcome({ data: { id: "vid_1", status: "pending" } }, "video")).toEqual({
      status: "pending",
      id: "vid_1",
    })
    expect(parseGenerateOutcome({ data: { status: "completed", url: "https://cdn.example/v.mp4" } }, "video")).toEqual({
      status: "ok",
      kind: "media",
      media: [{ mime: "video/mp4", url: "https://cdn.example/v.mp4" }],
    })
    expect(
      parseGenerateOutcome(
        { data: { id: "video_1", status: "completed", blobs: [{ id: "blob_1", mime: "video/mp4", bytes: 10 }] } },
        "video",
      ),
    ).toEqual({
      status: "ok",
      kind: "media",
      media: [{ mime: "video/mp4", url: "/api/experimental/blob/blob_1" }],
    })
    expect(parseGenerateOutcome({ data: { id: "video_1", status: "error", error: "provider failed" } }, "video")).toEqual({
      status: "error",
      kind: "error",
      message: "provider failed",
    })
  })

  test("posts to the generate routes with auth and surfaces provider-missing errors", async () => {
    const requests: Array<{ url: string; init?: RequestInit; body?: string }> = []
    const fetchImpl = (async (input: string, init?: RequestInit) => {
      requests.push({ url: input, init, body: typeof init?.body === "string" ? init.body : undefined })

      if (input.endsWith("/api/experimental/generate/speech")) {
        return Response.json({ message: "No provider configured for speech" }, { status: 503 })
      }

      return Response.json({ data: { images: [{ url: "https://cdn.example/a.png", mime: "image/png" }] } })
    }) as unknown as typeof fetch

    const image = await generateImage({
      baseUrl: "https://server.example",
      password: "secret",
      prompt: "a cat",
      model: "openai/gpt-image-1",
      fetch: fetchImpl,
    })

    expect(image).toEqual({
      status: "ok",
      kind: "media",
      media: [{ mime: "image/png", url: "https://cdn.example/a.png" }],
    })
    expect(requests[0]?.url).toBe("https://server.example/api/experimental/generate/image")
    expect(new Headers(requests[0]?.init?.headers).get("authorization")).toBe(`Basic ${btoa("coderrupee:secret")}`)
    expect(JSON.parse(requests[0]?.body ?? "{}")).toEqual({
      prompt: "a cat",
      model: { providerID: "openai", id: "gpt-image-1" },
    })

    const speech = await generateSpeech({ baseUrl: "https://server.example", text: "hi", fetch: fetchImpl })

    expect(speech).toEqual({
      status: "error",
      kind: "provider-missing",
      message: "No provider configured for speech",
    })
  })

  test("transcribes audio and polls video jobs", async () => {
    const requests: string[] = []
    const fetchImpl = (async (input: string, init?: RequestInit) => {
      requests.push(input)

      if (input.includes("transcription")) {
        const body = typeof init?.body === "string" ? init.body : "{}"
        expect(JSON.parse(body)).toEqual({
          audio: { data: "QUJD", mime: "audio/mpeg", name: "clip.mp3" },
          model: "whisper-1",
        })

        return Response.json({ data: { text: "spoken words" } })
      }
      if (input.endsWith("/generate/video")) return Response.json({ data: { id: "vid_1", status: "running" } })
      if (input.endsWith("/generate/video/vid_1")) return Response.json({ data: { id: "vid_1", status: "completed", blobs: [{ id: "blob_1", mime: "video/mp4", bytes: 10 }] } })

      return new Response(null, { status: 404 })
    }) as unknown as typeof fetch

    const transcription = await generateTranscription({
      baseUrl: "https://server.example",
      audio: { data: "QUJD", mime: "audio/mpeg", name: "clip.mp3" },
      model: "whisper-1",
      fetch: fetchImpl,
    })

    expect(transcription).toEqual({ status: "ok", kind: "text", text: "spoken words" })

    const video = await generateVideo({
      baseUrl: "https://server.example",
      prompt: "waves",
      fetch: fetchImpl,
      intervalMs: 0,
      attempts: 2,
    })

    expect(video).toEqual({
      status: "ok",
      kind: "media",
      media: [{ mime: "video/mp4", url: "/api/experimental/blob/blob_1" }],
    })
    expect(requests.map((request) => new URL(request, "http://x").pathname)).toEqual([
      "/api/experimental/generate/transcription",
      "/api/experimental/generate/video",
      "/api/experimental/generate/video/vid_1",
    ])
  })

  test("reports unsupported when the generate route is missing", async () => {
    const result = await createVideo({
      baseUrl: "https://server.example",
      prompt: "x",
      fetch: (async () => new Response(null, { status: 404 })) as unknown as typeof fetch,
    })

    expect(result).toEqual({ status: "error", kind: "unsupported", message: "HTTP 404" })
  })

  test("video get reports pending jobs and errors", async () => {
    const pending = await getVideo({
      baseUrl: "https://server.example",
      id: "vid_1",
      fetch: (async (input: string) => {
        expect(input).toContain("/generate/video/vid_1")

        return Response.json({ data: { id: "vid_1", status: "running" } })
      }) as unknown as typeof fetch,
    })

    expect(pending).toEqual({ status: "pending", id: "vid_1" })
  })
})
