import { describe, expect, test } from "bun:test"
import { createMcpAppBridge, type McpAppBridgeOptions } from "./bridge"
import { MCP_APP_MAX_HEIGHT, MCP_APP_METHODS, MCP_APP_PROTOCOL_VERSION, type JsonRpcMessage } from "./protocol"

const target = {}

function setup(overrides: Partial<McpAppBridgeOptions> = {}) {
  const posted: JsonRpcMessage[] = []
  const calls: string[] = []
  const bridge = createMcpAppBridge({
    target: () => target,
    post: (message) => posted.push(message),
    hostInfo: { name: "Test", version: "1" },
    onOpenLink: (url) => {
      calls.push(`open:${url}`)
    },
    onMessage: (message) => {
      calls.push(`message:${message.role}:${message.text}`)
    },
    onUpdateModelContext: (context) => {
      calls.push(`context:${JSON.stringify(context)}`)
    },
    onReadResource: (uri) => ({ contents: [{ type: "text", uri, text: "<p>ok</p>", mimeType: "text/html" }] }),
    ...overrides,
  })

  const receive = (data: unknown, origin = "null", source: unknown = target) =>
    bridge.receive({ origin, source, data })

  return { bridge, posted, calls, receive }
}

describe("MCP Apps bridge", () => {
  test("initializes with the 2026-01-26 contract, default capabilities and inline host context", async () => {
    const { bridge, receive, posted } = setup({
      csp: { connectDomains: ["https://api.example"], resourceDomains: [], frameDomains: [], baseUriDomains: [] },
    })

    const response = await receive({
      jsonrpc: "2.0",
      id: 1,
      method: MCP_APP_METHODS.initialize,
      params: { protocolVersion: MCP_APP_PROTOCOL_VERSION, appInfo: { name: "app" } },
    })

    expect(MCP_APP_PROTOCOL_VERSION).toBe("2026-01-26")
    expect(response).toEqual({
      jsonrpc: "2.0",
      id: 1,
      result: {
        protocolVersion: "2026-01-26",
        hostInfo: { name: "Test", version: "1" },
        hostCapabilities: {
          openLinks: {},
          serverTools: {},
          serverResources: {},
          logging: {},
          sandbox: {
            csp: { connectDomains: ["https://api.example"], resourceDomains: [], frameDomains: [], baseUriDomains: [] },
            permissions: {},
          },
        },
        hostContext: {
          theme: "light",
          locale: "en",
          timeZone: "UTC",
          displayMode: "inline",
          availableDisplayModes: ["inline"],
          containerDimensions: { maxHeight: MCP_APP_MAX_HEIGHT },
          platform: "desktop",
        },
      },
    })
    expect(posted).toHaveLength(1)
    expect(bridge.initialized()).toBe(false)
    await receive({ jsonrpc: "2.0", method: MCP_APP_METHODS.initialized })
    expect(bridge.initialized()).toBe(true)
    expect(bridge.displayMode()).toBe("inline")
  })

  test("echoes the app's protocol version and merges host context and capabilities", async () => {
    const { receive } = setup({
      hostCapabilities: { logging: { level: "debug" } },
      hostContext: { theme: "dark", locale: "de", timeZone: "Europe/Berlin" },
    })
    const response = await receive({
      jsonrpc: "2.0",
      id: "init",
      method: MCP_APP_METHODS.initialize,
      params: { protocolVersion: "2025-06-18" },
    })

    expect(response).toMatchObject({
      result: {
        protocolVersion: "2025-06-18",
        hostCapabilities: { logging: { level: "debug" }, openLinks: {} },
        hostContext: { theme: "dark", locale: "de", timeZone: "Europe/Berlin", displayMode: "inline", availableDisplayModes: ["inline"] },
      },
    })
  })

  test("ignores messages from another source or origin, including empty origins and wildcards", async () => {
    const { bridge, receive, posted } = setup()

    expect(await receive({ jsonrpc: "2.0", id: 1, method: MCP_APP_METHODS.initialize }, "null", {})).toBeUndefined()
    expect(await receive({ jsonrpc: "2.0", id: 1, method: MCP_APP_METHODS.initialize }, "https://evil.example")).toBeUndefined()
    expect(await receive({ jsonrpc: "2.0", id: 1, method: MCP_APP_METHODS.initialize }, "")).toBeUndefined()
    expect(await receive("not json-rpc")).toBeUndefined()
    expect(await receive({ jsonrpc: "2.0", id: Number.NaN, method: MCP_APP_METHODS.initialize })).toBeUndefined()
    expect(posted).toHaveLength(0)
    expect(bridge.initialized()).toBe(false)

    const custom = setup({ allowedOrigin: "https://apps.example" })
    expect(await custom.receive({ jsonrpc: "2.0", id: 1, method: MCP_APP_METHODS.ping }, "null")).toBeUndefined()
    expect(await custom.receive({ jsonrpc: "2.0", id: 1, method: MCP_APP_METHODS.ping }, "https://apps.example")).toMatchObject({
      result: {},
    })
    const wildcard = setup({ allowedOrigin: "*" })
    expect(await wildcard.receive({ jsonrpc: "2.0", id: 1, method: MCP_APP_METHODS.ping }, "*")).toBeUndefined()
    expect(await wildcard.receive({ jsonrpc: "2.0", id: 1, method: MCP_APP_METHODS.ping }, "null")).toMatchObject({ result: {} })
  })

  test("answers ping and resolves display mode requests to inline only", async () => {
    const { bridge, receive } = setup()

    expect(await receive({ jsonrpc: "2.0", id: 1, method: MCP_APP_METHODS.ping })).toEqual({
      jsonrpc: "2.0",
      id: 1,
      result: {},
    })
    expect(await receive({ jsonrpc: "2.0", id: 2, method: MCP_APP_METHODS.requestDisplayMode, params: { mode: "fullscreen" } })).toMatchObject({
      result: { mode: "inline" },
    })
    expect(await receive({ jsonrpc: "2.0", id: 3, method: MCP_APP_METHODS.requestDisplayMode, params: { mode: "pip" } })).toMatchObject({
      result: { mode: "inline" },
    })
    expect(await receive({ jsonrpc: "2.0", id: 4, method: MCP_APP_METHODS.requestDisplayMode, params: { mode: "popup" } })).toMatchObject({
      error: { code: -32602, message: "Unknown display mode" },
    })
    expect(bridge.displayMode()).toBe("inline")
  })

  test("opens only http, https and mailto links, normalized", async () => {
    const { receive, calls } = setup()

    expect(await receive({ jsonrpc: "2.0", id: 1, method: MCP_APP_METHODS.openLink, params: { url: "https://example.com/a" } })).toMatchObject({
      result: {},
    })
    expect(await receive({ jsonrpc: "2.0", id: 2, method: MCP_APP_METHODS.openLink, params: { url: "mailto:hi@example.com" } })).toMatchObject({
      result: {},
    })
    expect(await receive({ jsonrpc: "2.0", id: 3, method: MCP_APP_METHODS.openLink, params: { url: "http://example.com" } })).toMatchObject({
      result: {},
    })
    for (const [index, url] of ["javascript:alert(1)", "data:text/html,hi", "file:///etc/passwd", "ftp://example.com", "vbscript:msgbox", "not a url"].entries()) {
      expect(await receive({ jsonrpc: "2.0", id: 10 + index, method: MCP_APP_METHODS.openLink, params: { url } })).toEqual({
        jsonrpc: "2.0",
        id: 10 + index,
        error: { code: -32602, message: "Invalid URL" },
      })
    }
    expect(calls).toEqual([
      "open:https://example.com/a",
      "open:mailto:hi@example.com",
      "open:http://example.com/",
    ])
  })

  test("scopes resource reads to ui:// URIs and strips content type tags", async () => {
    const { receive, calls } = setup()

    expect(await receive({ jsonrpc: "2.0", id: 1, method: MCP_APP_METHODS.resourceRead, params: { uri: "ui://app/view" } })).toEqual({
      jsonrpc: "2.0",
      id: 1,
      result: { contents: [{ uri: "ui://app/view", text: "<p>ok</p>", mimeType: "text/html" }] },
    })
    expect(await receive({ jsonrpc: "2.0", id: 2, method: MCP_APP_METHODS.resourceRead })).toMatchObject({
      error: { code: -32602, message: "resources/read needs a uri" },
    })
    for (const uri of ["file:///etc/passwd", "ui://", "ui://app/view with space", "https://example.com"]) {
      expect(await receive({ jsonrpc: "2.0", id: 3, method: MCP_APP_METHODS.resourceRead, params: { uri } })).toMatchObject({
        error: { code: -32602 },
      })
    }
    expect(await receive({ jsonrpc: "2.0", id: 4, method: "unknown/method" })).toEqual({
      jsonrpc: "2.0",
      id: 4,
      error: { code: -32601, message: "Method not found: unknown/method" },
    })
    expect(calls).toEqual([])

    const scoped = setup({ allowedResourceUri: (uri) => uri === "ui://app/only" })
    expect(await scoped.receive({ jsonrpc: "2.0", id: 1, method: MCP_APP_METHODS.resourceRead, params: { uri: "ui://app/other" } })).toMatchObject({
      error: { code: -32602 },
    })
    expect(await scoped.receive({ jsonrpc: "2.0", id: 2, method: MCP_APP_METHODS.resourceRead, params: { uri: "ui://app/only" } })).toMatchObject({
      result: { contents: [{ uri: "ui://app/only" }] },
    })
  })

  test("handles message and model context updates", async () => {
    const { bridge, receive, calls } = setup()

    expect(
      await receive({
        jsonrpc: "2.0",
        id: 1,
        method: MCP_APP_METHODS.message,
        params: { role: "user", content: [{ type: "text", text: "hello" }] },
      }),
    ).toMatchObject({ result: {} })
    expect(await receive({ jsonrpc: "2.0", id: 2, method: MCP_APP_METHODS.message, params: {} })).toMatchObject({
      error: { code: -32602 },
    })
    expect(
      await receive({
        jsonrpc: "2.0",
        id: 3,
        method: MCP_APP_METHODS.updateModelContext,
        params: { content: [{ type: "text", text: "state" }], structuredContent: { count: 2 } },
      }),
    ).toMatchObject({ result: {} })
    expect(calls).toEqual([
      "message:user:hello",
      'context:{"content":[{"type":"text","text":"state"}],"structuredContent":{"count":2}}',
    ])
    expect(bridge.modelContext()).toEqual({
      content: [{ type: "text", text: "state" }],
      structuredContent: { count: 2 },
    })
  })

  test("notifies the app and stops after disposal", async () => {
    const { bridge, receive, posted } = setup()

    bridge.notify(MCP_APP_METHODS.hostContextChanged, { theme: "dark" })
    expect(posted).toEqual([{ jsonrpc: "2.0", method: MCP_APP_METHODS.hostContextChanged, params: { theme: "dark" } }])
    bridge.dispose()
    expect(await receive({ jsonrpc: "2.0", id: 1, method: MCP_APP_METHODS.initialize })).toBeUndefined()
    expect(posted).toHaveLength(1)
  })
})
