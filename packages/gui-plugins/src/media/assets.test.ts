import { describe, expect, test } from "bun:test"
import { fetchSessionAssets, parseSessionAssets, SESSION_ASSET_CONTRACT } from "./assets"

/* oxlint-disable anti-slop/require-safety-comment-for-type-assertion, anti-slop/no-chained-type-assertions, typescript-eslint/no-unsafe-type-assertion -- minimal fetch fixtures */

describe("session assets API", () => {
  test("normalizes array, data and assets response shapes", () => {
    expect(parseSessionAssets([{ id: "a", mime: "audio/mpeg", url: "/a" }])).toEqual([
      { id: "a", mime: "audio/mpeg", url: "/a" },
    ])
    expect(parseSessionAssets({ data: [{ id: "b", mime: "video/mp4", url: "/b", generated: true }] })).toEqual([
      { id: "b", mime: "video/mp4", url: "/b", generated: true },
    ])
    expect(parseSessionAssets({ assets: [{ name: "doc.pdf", uri: "file:///doc.pdf" }] })).toEqual([
      { id: "asset-1", name: "doc.pdf", uri: "file:///doc.pdf" },
    ])
    expect(parseSessionAssets({ data: { assets: [{ id: "c", mime: "image/png", url: "/c" }] } })).toHaveLength(1)
    expect(parseSessionAssets("nope")).toEqual([])
  })

  test("normalizes the real session asset endpoint's SessionAsset.Info shape", () => {
    const hash = "a".repeat(64)
    const result = parseSessionAssets({
      location: { directory: "/repo" },
      data: [
        {
          sessionID: "ses_1",
          messageID: "msg_1",
          hash,
          uri: `media:${hash}`,
          mime: "image/png",
          bytes: 2048,
          name: "shot.png",
        },
      ],
    })

    expect(result).toEqual([
      {
        id: hash,
        hash,
        sessionID: "ses_1",
        messageID: "msg_1",
        uri: `media:${hash}`,
        mime: "image/png",
        size: 2048,
        name: "shot.png",
      },
    ])
  })

  test("falls back from the experimental endpoint to the session endpoint", async () => {
    const requests: string[] = []
    const result = await fetchSessionAssets({
      sessionID: "ses_1",
      baseUrl: "https://server.example",
      password: "secret",
      fetch: (async (input: string, init?: RequestInit) => {
        requests.push(input)

        if (input.includes("/experimental/")) return new Response(null, { status: 404 })
        expect(new Headers(init?.headers).get("authorization")).toBe(`Basic ${btoa("coderrupee:secret")}`)

        return Response.json({ assets: [{ id: "v1", mime: "video/mp4", url: "/v1" }] })
      }) as unknown as typeof fetch,
    })

    expect(requests).toEqual([
      "https://server.example/api/experimental/session/ses_1/asset",
      "https://server.example/api/session/ses_1",
    ])
    expect(result).toEqual({ status: "ok", assets: [{ id: "v1", mime: "video/mp4", url: "/v1" }] })
  })

  test("reads the real experimental endpoint with the session directory and auth", async () => {
    const requests: string[] = []
    const hash = "b".repeat(64)
    const result = await fetchSessionAssets({
      sessionID: "ses_1",
      directory: "/repo",
      baseUrl: "https://server.example",
      password: "secret",
      fetch: (async (input: string, init?: RequestInit) => {
        requests.push(input)
        expect(new Headers(init?.headers).get("authorization")).toBe(`Basic ${btoa("coderrupee:secret")}`)

        return Response.json({
          location: { directory: "/repo" },
          data: [{ sessionID: "ses_1", hash, uri: `media:${hash}`, mime: "audio/mpeg", bytes: 12 }],
        })
      }) as unknown as typeof fetch,
    })

    expect(requests).toEqual([
      "https://server.example/api/experimental/session/ses_1/asset?location%5Bdirectory%5D=%2Frepo",
    ])
    expect(result).toEqual({
      status: "ok",
      assets: [{ id: hash, hash, sessionID: "ses_1", uri: `media:${hash}`, mime: "audio/mpeg", size: 12 }],
    })
  })

  test("reports the required backend contract when neither endpoint exists", async () => {
    const result = await fetchSessionAssets({
      sessionID: "ses_1",
      fetch: (async () => new Response(null, { status: 404 })) as unknown as typeof fetch,
    })

    expect(result).toEqual({ status: "unsupported", required: SESSION_ASSET_CONTRACT })
  })
})
