import { describe, expect, test } from "bun:test"
import {
  buildCspPolicy,
  buildMcpAppDocument,
  clampHeight,
  MCP_APP_MAX_DOC_BYTES,
  MCP_APP_MAX_HEIGHT,
  MCP_APP_PROTOCOL_VERSION,
  stripResourceTypes,
  validCspSource,
  withCspPolicy,
  type JsonValue,
} from "./protocol"
import { MCP_UI_RESOURCE_CONTRACT, readUiResource } from "./resource"

/* oxlint-disable anti-slop/require-safety-comment-for-type-assertion, anti-slop/no-chained-type-assertions, typescript-eslint/no-unsafe-type-assertion -- minimal fetch fixtures */

const htmlDocument = (text: string, meta?: Record<string, unknown>) => ({
  contents: [{ uri: "ui://weather/current", mimeType: "text/html", text, ...(meta ? { _meta: { ui: meta } } : {}) }],
})

describe("MCP UI resource read", () => {
  test("reads HTML from the standard endpoint with the session directory and wraps it in a CSP document", async () => {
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
            ...htmlDocument("<html>app</html>", {
              prefersBorder: false,
              csp: {
                connectDomains: ["https://api.weather.example", "https://bad.example; script-src *"],
                resourceDomains: ["https://cdn.weather.example"],
                frameDomains: [],
                baseUriDomains: [],
              },
            }),
          },
        })
      }) as unknown as typeof fetch,
    })

    expect(requests).toEqual([
      "https://server.example/api/mcp/resource/read?uri=ui%3A%2F%2Fweather%2Fcurrent&location%5Bdirectory%5D=%2Frepo",
    ])
    expect(result.status).toBe("ok")
    if (result.status !== "ok") return
    expect(result.border).toBe(false)
    expect(result.csp).toEqual({
      connectDomains: ["https://api.weather.example"],
      resourceDomains: ["https://cdn.weather.example"],
      frameDomains: [],
      baseUriDomains: [],
    })
    expect(result.html).toContain('http-equiv="Content-Security-Policy"')
    expect(result.html).toContain("default-src 'none'")
    expect(result.html).toContain("connect-src https://api.weather.example")
    expect(result.html).not.toContain("script-src *")
    expect(result.html.endsWith("<html>app</html>")).toBe(true)
  })

  test("rejects non-ui URIs before making a request", async () => {
    let called = false
    const result = await readUiResource({
      uri: "file:///etc/passwd",
      fetch: (async () => {
        called = true
        return Response.json({})
      }) as unknown as typeof fetch,
    })

    expect(result).toEqual({ status: "error", message: "Only ui:// resources can be read" })
    expect(called).toBe(false)
  })

  test("falls back to the experimental endpoint and reports the contract when neither exists", async () => {
    const requests: string[] = []
    const ok = await readUiResource({
      uri: "ui://app",
      fetch: (async (input: string) => {
        requests.push(input)

        if (input.includes("/api/mcp/resource/read")) return new Response(null, { status: 404 })

        return Response.json({ contents: [{ uri: "ui://app", type: "text", mimeType: "text/html", text: "<b>ok</b>" }] })
      }) as unknown as typeof fetch,
    })

    expect(ok.status).toBe("ok")
    if (ok.status === "ok") expect(ok.html.endsWith("<b>ok</b>")).toBe(true)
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

describe("MCP App document and CSP policy", () => {
  test("accepts only well-formed CSP sources", () => {
    for (const valid of [
      "https://api.example",
      "http://localhost:3000/path",
      "wss://*.example.com:*/ws",
      "https://Example.COM",
      "https://*.example.com",
    ]) expect(validCspSource(valid)).toBe(true)

    for (const invalid of [
      "https://bad.example; script-src *",
      "https://",
      "https://exa mple.com",
      "https://example.com:abc",
      "https://example.com/<script>",
      "data:text/html,x",
      "example.com",
      "https://*.",
    ]) expect(validCspSource(invalid)).toBe(false)
  })

  test("builds the strict policy and prepends doctype plus meta", () => {
    const policy = buildCspPolicy({
      connectDomains: ["https://api.example"],
      resourceDomains: ["https://cdn.example"],
      frameDomains: [],
      baseUriDomains: [],
    })

    expect(policy).toBe(
      "default-src 'none'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: data: https://cdn.example; style-src 'self' 'unsafe-inline' blob: data: https://cdn.example; img-src 'self' data: blob: https://cdn.example; font-src 'self' data: blob: https://cdn.example; media-src 'self' data: blob: https://cdn.example; worker-src 'self' blob: https://cdn.example; connect-src https://api.example; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'self'",
    )
    expect(withCspPolicy("<p>x</p>", policy)).toBe(
      `<!doctype html><meta http-equiv="Content-Security-Policy" content="${policy}"><p>x</p>`,
    )
  })

  test("selects the part matching the requested URI, decodes blobs and enforces limits", () => {
    const content: JsonValue = {
      contents: [
        { uri: "ui://other", mimeType: "text/html", text: "<p>other</p>" },
        {
          uri: "ui://app/view",
          mimeType: "text/html; charset=utf-8",
          blob: Buffer.from("<p>blob</p>").toString("base64"),
          _meta: { ui: { prefersBorder: false } },
        },
      ],
    }
    const built = buildMcpAppDocument(content, "ui://app/view")

    expect(built.status).toBe("ok")
    if (built.status !== "ok") return
    expect(built.document.html.endsWith("<p>blob</p>")).toBe(true)
    expect(built.document.border).toBe(false)
    expect(built.document.csp.connectDomains).toEqual([])

    expect(buildMcpAppDocument({ contents: [{ uri: "ui://app", mimeType: "image/png", text: "x" }] }, "ui://app")).toEqual({
      status: "none",
    })
    expect(buildMcpAppDocument({ contents: [{ uri: "ui://app", mimeType: "text/html", text: "x".repeat(MCP_APP_MAX_DOC_BYTES + 1) }] }, "ui://app")).toEqual({
      status: "error",
      message: "MCP App document exceeds maximum size.",
    })
    expect(buildMcpAppDocument({ contents: [{ uri: "ui://app", mimeType: "text/html", blob: "!!!not base64!!!" }] }, "ui://app")).toEqual({
      status: "error",
      message: "Invalid base64 document.",
    })
    expect(buildMcpAppDocument(undefined, "ui://app")).toEqual({ status: "none" })
  })

  test("strips resource type tags and clamps reported heights", () => {
    expect(stripResourceTypes({ contents: [{ type: "text", uri: "ui://a", text: "x" }, { type: "blob" }] })).toEqual({
      contents: [{ uri: "ui://a", text: "x" }, {}],
    })
    expect(stripResourceTypes(undefined)).toEqual({ contents: [] })
    expect(clampHeight(120.2)).toBe(121)
    expect(clampHeight(5000)).toBe(MCP_APP_MAX_HEIGHT)
    expect(clampHeight(-5)).toBe(0)
    expect(clampHeight(Number.NaN)).toBeUndefined()
    expect(MCP_APP_PROTOCOL_VERSION).toBe("2026-01-26")
  })
})
