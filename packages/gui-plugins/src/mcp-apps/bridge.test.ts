import { describe, expect, test } from "bun:test"
import { createMcpAppBridge } from "./bridge"
import { MCP_APP_METHODS, type JsonRpcMessage } from "./protocol"

const target = {}

function setup() {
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
    onRequestDisplayMode: () => "fullscreen",
    onReadResource: (uri) => ({ contents: [{ uri, text: "<p>ok</p>", mimeType: "text/html" }] }),
  })

  const receive = (data: unknown, origin = "null", source: unknown = target) =>
    bridge.receive({ origin, source, data })

  return { bridge, posted, calls, receive }
}

describe("MCP Apps bridge", () => {
  test("initializes the app and answers with host capabilities", async () => {
    const { bridge, receive, posted } = setup()

    const response = await receive({
      jsonrpc: "2.0",
      id: 1,
      method: MCP_APP_METHODS.initialize,
      params: { protocolVersion: "2025-06-18", appInfo: { name: "app" } },
    })

    expect(response).toMatchObject({
      jsonrpc: "2.0",
      id: 1,
      result: { protocolVersion: "2025-06-18", hostInfo: { name: "Test", version: "1" }, hostContext: {} },
    })
    expect(posted).toHaveLength(1)
    expect(bridge.initialized()).toBe(false)
    await receive({ jsonrpc: "2.0", method: MCP_APP_METHODS.initialized })
    expect(bridge.initialized()).toBe(true)
  })

  test("ignores messages from another source or origin and malformed payloads", async () => {
    const { bridge, receive, posted } = setup()

    expect(await receive({ jsonrpc: "2.0", id: 1, method: MCP_APP_METHODS.initialize }, "null", {})).toBeUndefined()
    expect(await receive({ jsonrpc: "2.0", id: 1, method: MCP_APP_METHODS.initialize }, "https://evil.example")).toBeUndefined()
    expect(await receive("not json-rpc")).toBeUndefined()
    expect(posted).toHaveLength(0)
    expect(bridge.initialized()).toBe(false)
  })

  test("handles open-link, display mode, message, context updates and resource reads", async () => {
    const { bridge, receive, calls } = setup()

    expect(await receive({ jsonrpc: "2.0", id: 1, method: MCP_APP_METHODS.openLink, params: { url: "https://example.com" } })).toMatchObject({
      result: {},
    })
    expect(await receive({ jsonrpc: "2.0", id: 2, method: MCP_APP_METHODS.openLink, params: { url: "javascript:alert(1)" } })).toMatchObject({
      error: { code: -32602 },
    })
    expect(await receive({ jsonrpc: "2.0", id: 3, method: MCP_APP_METHODS.requestDisplayMode, params: { mode: "fullscreen" } })).toMatchObject({
      result: { mode: "fullscreen" },
    })
    expect(bridge.displayMode()).toBe("fullscreen")
    expect(
      await receive({
        jsonrpc: "2.0",
        id: 4,
        method: MCP_APP_METHODS.message,
        params: { role: "user", content: [{ type: "text", text: "hello" }] },
      }),
    ).toMatchObject({ result: {} })
    expect(
      await receive({
        jsonrpc: "2.0",
        id: 5,
        method: MCP_APP_METHODS.updateModelContext,
        params: { content: [{ type: "text", text: "state" }], structuredContent: { count: 2 } },
      }),
    ).toMatchObject({ result: {} })
    expect(await receive({ jsonrpc: "2.0", id: 6, method: MCP_APP_METHODS.resourceRead, params: { uri: "ui://app/view" } })).toMatchObject({
      result: { contents: [{ uri: "ui://app/view", text: "<p>ok</p>", mimeType: "text/html" }] },
    })
    expect(await receive({ jsonrpc: "2.0", id: 7, method: MCP_APP_METHODS.resourceRead, params: { uri: "file:///etc/passwd" } })).toMatchObject({
      error: { code: -32602 },
    })
    expect(await receive({ jsonrpc: "2.0", id: 8, method: "unknown/method" })).toMatchObject({
      error: { code: -32601 },
    })

    expect(calls).toEqual([
      "open:https://example.com",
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
