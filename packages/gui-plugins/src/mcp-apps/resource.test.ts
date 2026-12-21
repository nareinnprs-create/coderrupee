import { describe, expect, test } from "bun:test"
import { MCP_UI_RESOURCE_CONTRACT, readUiResource } from "./resource"

/* oxlint-disable anti-slop/require-safety-comment-for-type-assertion, anti-slop/no-chained-type-assertions, typescript-eslint/no-unsafe-type-assertion -- minimal fetch fixtures */

describe("MCP UI resource read", () => {
  test("reads HTML from the standard endpoint with the session directory", async () => {
    const requests: string[] = []
    const result = await readUiResource({
      uri: "ui://weather/current",
      baseUrl: "https://server.example",
      password: "secret",
      directory: "/repo",
      fetch: (async (input: string, init?: RequestInit) => {
        requests.push(input)
        expect(new Headers(init?.headers).get("authorization")).toBe(`Basic ${btoa("coderrupee:secret")}`)

        return Response.json({
          location: { directory: "/repo" },
          data: {
            server: "weather",
            uri: "ui://weather/current",
            contents: [{ type: "text", uri: "ui://weather/current", mimeType: "text/html", text: "<html>app</html>" }],
          },
        })
      }) as unknown as typeof fetch,
    })

    expect(result).toEqual({ status: "ok", html: "<html>app</html>" })
    expect(requests).toEqual([
      "https://server.example/api/mcp/resource/read?uri=ui%3A%2F%2Fweather%2Fcurrent&location%5Bdirectory%5D=%2Frepo",
    ])
  })

  test("falls back to the experimental endpoint and reports the contract when neither exists", async () => {
    const requests: string[] = []
    const ok = await readUiResource({
      uri: "ui://app",
      fetch: (async (input: string) => {
        requests.push(input)

        if (input.includes("/api/mcp/resource/read")) return new Response(null, { status: 404 })

        return Response.json({ contents: [{ type: "text", mimeType: "text/html", text: "<b>ok</b>" }] })
      }) as unknown as typeof fetch,
    })

    expect(ok).toEqual({ status: "ok", html: "<b>ok</b>" })
    expect(requests.map((request) => new URL(request, "http://x").pathname)).toEqual([
      "/api/mcp/resource/read",
      "/api/experimental/mcp/resource/read",
    ])

    const missing = await readUiResource({
      uri: "ui://app",
      fetch: (async () => new Response(null, { status: 404 })) as unknown as typeof fetch,
    })

    expect(missing).toEqual({ status: "unsupported", required: MCP_UI_RESOURCE_CONTRACT })
  })

  test("surfaces server errors instead of treating them as a missing endpoint", async () => {
    const result = await readUiResource({
      uri: "ui://missing",
      fetch: (async () =>
        Response.json({ message: "MCP resource not found: ui://missing" }, { status: 400 })) as unknown as typeof fetch,
    })

    expect(result).toEqual({ status: "error", message: "MCP resource not found: ui://missing" })
  })
})
