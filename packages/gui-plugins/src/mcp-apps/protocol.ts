/** A JSON value, as MCP Apps bridge messages carry it. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }

export type JsonRpcId = string | number

export type JsonRpcRequest = {
  readonly jsonrpc: "2.0"
  readonly id: JsonRpcId
  readonly method: string
  readonly params?: JsonValue
}

export type JsonRpcNotification = {
  readonly jsonrpc: "2.0"
  readonly method: string
  readonly params?: JsonValue
}

export type JsonRpcResponse = {
  readonly jsonrpc: "2.0"
  readonly id: JsonRpcId
  readonly result?: JsonValue
  readonly error?: { readonly code: number; readonly message: string; readonly data?: JsonValue }
}

export type JsonRpcMessage = JsonRpcRequest | JsonRpcNotification | JsonRpcResponse

export const MCP_APP_PROTOCOL_VERSION = "2025-06-18"

export const MCP_APP_METHODS = {
  initialize: "ui/initialize",
  initialized: "ui/notifications/initialized",
  resourceRead: "resources/read",
  openLink: "ui/open-link",
  requestDisplayMode: "ui/request-display-mode",
  message: "ui/message",
  updateModelContext: "ui/update-model-context",
  toolInput: "ui/notifications/tool-input",
  toolResult: "ui/notifications/tool-result",
  hostContextChanged: "ui/notifications/host-context-changed",
} as const

export type McpAppDisplayMode = "inline" | "fullscreen" | "pip"

export const MCP_APP_DISPLAY_MODES: readonly McpAppDisplayMode[] = ["inline", "fullscreen", "pip"]

export function isUiResource(uri: string) {
  return uri.startsWith("ui://")
}

/** Links an MCP app may ask the host to open: web pages and mail links only. */
export function allowedOpenLink(url: string) {
  if (!URL.canParse(url)) return false

  return /^(https?:|mailto:)/i.test(new URL(url).protocol)
}

export function isDisplayMode(value: string): value is McpAppDisplayMode {
  return value === "inline" || value === "fullscreen" || value === "pip"
}

function objectRecord(value: unknown): Readonly<Record<string, unknown>> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined

  return Object.fromEntries(Object.entries(value))
}

/** Parses an unknown postMessage payload into a JSON-RPC 2.0 request, notification or response. */
export function parseJsonRpcMessage(data: unknown): JsonRpcMessage | undefined {
  const record = objectRecord(data)

  if (!record || record.jsonrpc !== "2.0") return undefined
  const id = record.id

  if (id !== undefined && typeof id !== "string" && typeof id !== "number") return undefined

  if (typeof record.method === "string") {
    const params = jsonValue(record.params)

    if (record.params !== undefined && params === undefined) return undefined

    return id === undefined
      ? { jsonrpc: "2.0", method: record.method, ...(params !== undefined ? { params } : {}) }
      : { jsonrpc: "2.0", id, method: record.method, ...(params !== undefined ? { params } : {}) }
  }

  if (id === undefined) return undefined
  const result = jsonValue(record.result)
  const detail = objectRecord(record.error)

  if (result !== undefined) return { jsonrpc: "2.0", id, result }
  if (detail && typeof detail.code === "number" && typeof detail.message === "string") {
    return { jsonrpc: "2.0", id, error: { code: detail.code, message: detail.message } }
  }

  return undefined
}

export function jsonRpcResult(id: JsonRpcId, result: JsonValue): JsonRpcResponse {
  return { jsonrpc: "2.0", id, result }
}

export function jsonRpcError(id: JsonRpcId, code: number, message: string): JsonRpcResponse {
  return { jsonrpc: "2.0", id, error: { code, message } }
}

export function jsonRpcNotification(method: string, params?: JsonValue): JsonRpcNotification {
  return { jsonrpc: "2.0", method, ...(params !== undefined ? { params } : {}) }
}

/** Converts structured-clone data to JSON when possible, rejecting functions, cycles and class instances. */
export function jsonValue(value: unknown): JsonValue | undefined {
  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value
  }

  if (Array.isArray(value)) {
    const items: JsonValue[] = []

    for (const item of value) {
      const next = jsonValue(item)

      if (next === undefined) return undefined
      items.push(next)
    }

    return items
  }

  if (typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    const result: { [key: string]: JsonValue } = {}

    for (const [key, item] of Object.entries(value)) {
      const next = jsonValue(item)

      if (next === undefined) return undefined
      result[key] = next
    }

    return result
  }

  return undefined
}

export function asRecord(value: JsonValue | undefined): Readonly<Record<string, JsonValue>> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined

  return Object.fromEntries(Object.entries(value))
}

/** Extracts plain text from a `ui/message` content string or MCP content block list. */
export function messageText(params: Readonly<Record<string, JsonValue>> | undefined) {
  const content = params?.content

  if (typeof content === "string") return content
  if (!Array.isArray(content)) return undefined

  const parts = content.flatMap((block) => {
    if (typeof block === "string") return [block]

    const record = asRecord(block)

    if (!record) return []
    if (record.type === "text" && typeof record.text === "string") return [record.text]
    if (record.type === "resource" && typeof record.text === "string") return [record.text]

    return [JSON.stringify(record)]
  })

  return parts.length > 0 ? parts.join("\n") : undefined
}

/** Finds an HTML `text/html` part in an MCP resource read result, including `Location.response` wrappers. */
export function resourceHtml(value: JsonValue | undefined): string | undefined {
  const record = asRecord(value)
  const data = record?.data === undefined ? undefined : asRecord(record.data)
  const contents = record?.contents ?? data?.contents ?? (Array.isArray(value) ? value : undefined)

  if (!Array.isArray(contents)) return undefined

  for (const part of contents) {
    const entry = asRecord(part)

    if (!entry || typeof entry.text !== "string") continue
    const mime = typeof entry.mimeType === "string" ? entry.mimeType : ""

    if (!mime || mime.startsWith("text/html")) return entry.text
  }

  return undefined
}
