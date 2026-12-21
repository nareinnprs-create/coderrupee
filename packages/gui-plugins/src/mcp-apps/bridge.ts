import {
  allowedOpenLink,
  asRecord,
  isDisplayMode,
  isUiResource,
  jsonRpcError,
  jsonRpcNotification,
  jsonRpcResult,
  MCP_APP_METHODS,
  MCP_APP_PROTOCOL_VERSION,
  messageText,
  parseJsonRpcMessage,
  type JsonRpcMessage,
  type JsonRpcResponse,
  type JsonValue,
  type McpAppDisplayMode,
} from "./protocol"

export type McpAppHostInfo = {
  readonly name: string
  readonly version: string
}

export type McpAppMessage = {
  readonly role: string
  readonly text: string
}

export type McpAppModelContext = {
  readonly content: JsonValue | undefined
  readonly structuredContent: JsonValue | undefined
}

export type McpAppBridgeOptions = {
  /** The iframe's window. Messages from any other source are ignored. */
  readonly target: () => object | null | undefined
  /** Sends a message to the app. The sandboxed iframe has an opaque origin, so the target origin is `*`. */
  readonly post: (message: JsonRpcMessage) => void
  readonly hostInfo?: McpAppHostInfo
  readonly hostCapabilities?: Readonly<Record<string, JsonValue>>
  readonly hostContext?: JsonValue
  /** Sandboxed iframes report `"null"`; set this only for an app served from a known origin. */
  readonly allowedOrigin?: string
  readonly onOpenLink?: (url: string) => void | Promise<void>
  readonly onMessage?: (message: McpAppMessage) => void | Promise<void>
  readonly onUpdateModelContext?: (context: McpAppModelContext) => void | Promise<void>
  readonly onRequestDisplayMode?: (mode: McpAppDisplayMode) => McpAppDisplayMode | Promise<McpAppDisplayMode>
  readonly onReadResource?: (uri: string) => JsonValue | Promise<JsonValue>
}

export type McpAppBridge = {
  readonly initialized: () => boolean
  readonly displayMode: () => McpAppDisplayMode
  readonly modelContext: () => McpAppModelContext | undefined
  readonly receive: (event: {
    readonly origin: string
    readonly source: unknown
    readonly data: unknown
  }) => Promise<JsonRpcResponse | undefined>
  readonly notify: (method: string, params?: JsonValue) => void
  readonly dispose: () => void
}

/** The host side of the MCP Apps `ui://` bridge: validates postMessage traffic and answers app requests. */
export function createMcpAppBridge(options: McpAppBridgeOptions): McpAppBridge {
  let initialized = false
  let displayMode: McpAppDisplayMode = "inline"
  let modelContext: McpAppModelContext | undefined
  let disposed = false
  const allowedOrigin = options.allowedOrigin ?? "null"

  const reply = (response: JsonRpcResponse) => {
    if (!disposed) options.post(response)
  }

  const handleRequest = async (
    id: string | number,
    method: string,
    params: Readonly<Record<string, JsonValue>> | undefined,
  ): Promise<JsonRpcResponse> => {
    switch (method) {
      case MCP_APP_METHODS.initialize: {
        const version = typeof params?.protocolVersion === "string" ? params.protocolVersion : MCP_APP_PROTOCOL_VERSION

        return jsonRpcResult(id, {
          protocolVersion: version,
          hostInfo: {
            name: options.hostInfo?.name ?? "CoderRupee",
            version: options.hostInfo?.version ?? "2",
          },
          hostCapabilities: options.hostCapabilities ?? {},
          hostContext: options.hostContext ?? {},
        })
      }
      case MCP_APP_METHODS.resourceRead: {
        const uri = params?.uri

        if (typeof uri !== "string" || !isUiResource(uri)) return jsonRpcError(id, -32602, "Only ui:// resources can be read")
        if (!options.onReadResource) return jsonRpcError(id, -32601, "resources/read is unavailable")

        try {
          return jsonRpcResult(id, await options.onReadResource(uri))
        } catch (cause) {
          return jsonRpcError(id, -32000, cause instanceof Error ? cause.message : "Resource read failed")
        }
      }
      case MCP_APP_METHODS.openLink: {
        const url = params?.url

        if (typeof url !== "string" || !allowedOpenLink(url)) return jsonRpcError(id, -32602, "Link is not allowed")

        try {
          await options.onOpenLink?.(url)
          return jsonRpcResult(id, {})
        } catch (cause) {
          return jsonRpcError(id, -32000, cause instanceof Error ? cause.message : "Open link failed")
        }
      }
      case MCP_APP_METHODS.requestDisplayMode: {
        const mode = params?.mode

        if (typeof mode !== "string" || !isDisplayMode(mode)) return jsonRpcError(id, -32602, "Unknown display mode")
        const next = (await options.onRequestDisplayMode?.(mode)) ?? mode

        displayMode = isDisplayMode(next) ? next : "inline"

        return jsonRpcResult(id, { mode: displayMode })
      }
      case MCP_APP_METHODS.message: {
        const text = messageText(params)

        if (text === undefined) return jsonRpcError(id, -32602, "Message content is required")
        const role = typeof params?.role === "string" ? params.role : "user"

        try {
          await options.onMessage?.({ role, text })
          return jsonRpcResult(id, {})
        } catch (cause) {
          return jsonRpcError(id, -32000, cause instanceof Error ? cause.message : "Message failed")
        }
      }
      case MCP_APP_METHODS.updateModelContext: {
        const content = params?.content
        const structuredContent = params?.structuredContent

        modelContext = { content, structuredContent }

        try {
          await options.onUpdateModelContext?.(modelContext)
          return jsonRpcResult(id, {})
        } catch (cause) {
          return jsonRpcError(id, -32000, cause instanceof Error ? cause.message : "Context update failed")
        }
      }
      default:
        return jsonRpcError(id, -32601, `Unknown method: ${method}`)
    }
  }

  return {
    initialized: () => initialized,
    displayMode: () => displayMode,
    modelContext: () => modelContext,
    async receive(event) {
      if (disposed) return undefined
      const target = options.target()

      if (!target || event.source !== target) return undefined
      if (event.origin !== allowedOrigin && event.origin !== "") return undefined
      const message = parseJsonRpcMessage(event.data)

      if (!message) return undefined

      if (!("method" in message)) return undefined
      const params = asRecord(message.params)

      if (!("id" in message)) {
        if (message.method === MCP_APP_METHODS.initialized) initialized = true

        return undefined
      }

      const response = await handleRequest(message.id, message.method, params)

      reply(response)

      return response
    },
    notify(method, params) {
      if (disposed) return
      options.post(jsonRpcNotification(method, params))
    },
    dispose() {
      disposed = true
    },
  }
}
