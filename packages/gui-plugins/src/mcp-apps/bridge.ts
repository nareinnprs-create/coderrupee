import {
  asRecord,
  clampHeight,
  EMPTY_MCP_APP_CSP,
  isDisplayMode,
  isUiResource,
  jsonRpcError,
  jsonRpcNotification,
  jsonRpcResult,
  MCP_APP_MAX_HEIGHT,
  MCP_APP_METHODS,
  MCP_APP_PROTOCOL_VERSION,
  messageText,
  parseJsonRpcMessage,
  stripResourceTypes,
  validateExternalLink,
  type JsonRpcMessage,
  type JsonRpcResponse,
  type JsonValue,
  type McpAppCsp,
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
  /** CSP allow-lists declared by the app's resource; reported to the app through `hostCapabilities.sandbox.csp`. */
  readonly csp?: McpAppCsp
  /** Sandboxed iframes report `"null"`; set this only for an app served from a known origin. Never `"*"`. */
  readonly allowedOrigin?: string
  /** Limits which `resources/read` URIs the app may request; defaults to `ui://` resources. */
  readonly allowedResourceUri?: (uri: string) => boolean
  readonly onOpenLink?: (url: string) => void | Promise<void>
  readonly onMessage?: (message: McpAppMessage) => void | Promise<void>
  readonly onUpdateModelContext?: (context: McpAppModelContext) => void | Promise<void>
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
  let modelContext: McpAppModelContext | undefined
  let disposed = false
  // The iframe is sandboxed with allow-scripts only, so its origin is opaque ("null"). A wildcard is never accepted.
  const allowedOrigin = options.allowedOrigin && options.allowedOrigin !== "*" ? options.allowedOrigin : "null"
  const allowedResourceUri = options.allowedResourceUri ?? isUiResource

  const hostCapabilities = (): JsonValue => ({
    openLinks: {},
    serverTools: {},
    serverResources: {},
    logging: {},
    sandbox: { csp: cspJson(options.csp ?? EMPTY_MCP_APP_CSP), permissions: {} },
    ...options.hostCapabilities,
  })

  const hostContext = (): JsonValue => ({
    theme: "light",
    locale: "en",
    timeZone: "UTC",
    displayMode: "inline",
    availableDisplayModes: ["inline"],
    containerDimensions: { maxHeight: MCP_APP_MAX_HEIGHT },
    platform: "desktop",
    ...(options.hostContext && typeof options.hostContext === "object" && !Array.isArray(options.hostContext)
      ? options.hostContext
      : {}),
  })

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
          hostCapabilities: hostCapabilities(),
          hostContext: hostContext(),
        })
      }
      case MCP_APP_METHODS.ping:
        return jsonRpcResult(id, {})
      case MCP_APP_METHODS.resourceRead: {
        const uri = params?.uri

        if (typeof uri !== "string" || !uri) return jsonRpcError(id, -32602, "resources/read needs a uri")
        if (!allowedResourceUri(uri)) return jsonRpcError(id, -32602, "Only ui:// resources can be read")
        if (!options.onReadResource) return jsonRpcError(id, -32601, "resources/read is unavailable")

        try {
          return jsonRpcResult(id, stripResourceTypes(await options.onReadResource(uri)))
        } catch (cause) {
          return jsonRpcError(id, -32000, cause instanceof Error ? cause.message : "Resource read failed")
        }
      }
      case MCP_APP_METHODS.openLink: {
        const url = typeof params?.url === "string" ? validateExternalLink(params.url) : undefined

        if (!url) return jsonRpcError(id, -32602, "Invalid URL")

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

        // The host supports inline views only; fullscreen and pip requests resolve to inline.
        return jsonRpcResult(id, { mode: "inline" })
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
        return jsonRpcError(id, -32601, `Method not found: ${method}`)
    }
  }

  return {
    initialized: () => initialized,
    displayMode: () => "inline",
    modelContext: () => modelContext,
    async receive(event) {
      if (disposed) return undefined
      const target = options.target()

      if (!target || event.source !== target) return undefined
      if (event.origin !== allowedOrigin) return undefined
      const message = parseJsonRpcMessage(event.data)

      if (!message) return undefined

      if (!("method" in message)) return undefined
      const params = asRecord(message.params)

      if (!("id" in message)) {
        if (message.method === MCP_APP_METHODS.initialized) initialized = true
        if (message.method === MCP_APP_METHODS.sizeChanged) clampHeight(Number(params?.height))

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

function cspJson(csp: McpAppCsp): JsonValue {
  return {
    connectDomains: [...csp.connectDomains],
    resourceDomains: [...csp.resourceDomains],
    frameDomains: [...csp.frameDomains],
    baseUriDomains: [...csp.baseUriDomains],
  }
}
