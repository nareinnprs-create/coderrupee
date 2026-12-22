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

/** Protocol version the bridge speaks to MCP App views (extension stable spec). */
export const MCP_APP_PROTOCOL_VERSION = "2026-01-26"

/** Upper bounds for an MCP App document and one JSON-RPC message body. */
export const MCP_APP_MAX_DOC_BYTES = 8 * 1024 * 1024
export const MCP_APP_MAX_MESSAGE_BYTES = 1024 * 1024

/** Initial inline height and the tallest inline view before it scrolls inside its own frame. */
export const MCP_APP_INITIAL_HEIGHT = 160
export const MCP_APP_MAX_HEIGHT = 640

/** The host draws views inline only; fullscreen and picture-in-picture are reported as unavailable. */
export const MCP_APP_DISPLAY_MODES: readonly McpAppDisplayMode[] = ["inline"]

export const MCP_APP_METHODS = {
  initialize: "ui/initialize",
  initialized: "ui/notifications/initialized",
  ping: "ping",
  toolCall: "tools/call",
  resourceRead: "resources/read",
  openLink: "ui/open-link",
  requestDisplayMode: "ui/request-display-mode",
  message: "ui/message",
  updateModelContext: "ui/update-model-context",
  toolInput: "ui/notifications/tool-input",
  toolResult: "ui/notifications/tool-result",
  sizeChanged: "ui/notifications/size-changed",
  hostContextChanged: "ui/notifications/host-context-changed",
} as const

export type McpAppDisplayMode = "inline" | "fullscreen" | "pip"

export function isUiResource(uri: string) {
  return uri.startsWith("ui://") && uri.length > "ui://".length && uri.length <= 2048 && !/[\u0000-\u0020\u007f]/.test(uri)
}

/** Links an MCP app may ask the host to open: web pages and mail links only, normalized through the URL parser. */
export function validateExternalLink(url: string): string | undefined {
  if (!URL.canParse(url)) return undefined
  const parsed = new URL(url)

  return /^(https?:|mailto:)$/.test(parsed.protocol) ? parsed.href : undefined
}

export function allowedOpenLink(url: string) {
  return validateExternalLink(url) !== undefined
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

  if (id !== undefined && typeof id !== "string" && !(typeof id === "number" && Number.isFinite(id))) return undefined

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
  if (value === null || typeof value === "string" || typeof value === "boolean") return value
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined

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

/** Declared and validated CSP allow-list domains from a resource's `_meta.ui.csp`. */
export type McpAppCsp = {
  readonly connectDomains: readonly string[]
  readonly resourceDomains: readonly string[]
  readonly frameDomains: readonly string[]
  readonly baseUriDomains: readonly string[]
}

export type McpAppDocument = {
  /** The document HTML, already prefixed with its doctype and CSP meta tag. */
  readonly html: string
  readonly border: boolean
  readonly csp: McpAppCsp
}

/** Matches the allow-listed CSP sources, preventing directive injection (same shape as the reference policy). */
export function validCspSource(value: string) {
  const rest = /^(?:https?|wss?):\/\//i.test(value) ? value.slice(value.indexOf("//") + 2) : undefined

  if (rest === undefined) return false
  const slash = rest.indexOf("/")
  const authority = slash < 0 ? rest : rest.slice(0, slash)
  const path = slash < 0 ? undefined : rest.slice(slash + 1)
  const colon = authority.lastIndexOf(":")
  const hostRaw = colon < 0 ? authority : authority.slice(0, colon)
  const port = colon < 0 ? undefined : authority.slice(colon + 1)
  const host = hostRaw.startsWith("*.") ? hostRaw.slice(2) : hostRaw

  if (!host) return false

  for (const label of host.split(".")) {
    if (!label || !/^[A-Za-z0-9-]+$/.test(label)) return false
  }

  if (port !== undefined && port !== "*" && !/^\d+$/.test(port)) return false
  if (path !== undefined && !/^[A-Za-z0-9_\-./~%]*$/.test(path)) return false

  return true
}

function filterSources(value: unknown): string[] {
  if (!Array.isArray(value)) return []

  return value.filter((item): item is string => typeof item === "string" && validCspSource(item))
}

/** Builds the sandboxed view CSP: no default network or objects, with only the declared domains allowed. */
export function buildCspPolicy(csp: McpAppCsp) {
  const resources = csp.resourceDomains.join(" ")
  const withExtra = (name: string, base: string, extra: string) => (extra ? `${name} ${base} ${extra}` : `${name} ${base}`)
  const listOr = (name: string, items: readonly string[], fallback: string) =>
    items.length > 0 ? `${name} ${items.join(" ")}` : `${name} ${fallback}`

  return [
    "default-src 'none'",
    withExtra("script-src", "'self' 'unsafe-inline' 'unsafe-eval' blob: data:", resources),
    withExtra("style-src", "'self' 'unsafe-inline' blob: data:", resources),
    withExtra("img-src", "'self' data: blob:", resources),
    withExtra("font-src", "'self' data: blob:", resources),
    withExtra("media-src", "'self' data: blob:", resources),
    withExtra("worker-src", "'self' blob:", resources),
    listOr("connect-src", csp.connectDomains, "'none'"),
    listOr("frame-src", csp.frameDomains, "'none'"),
    "object-src 'none'",
    "form-action 'none'",
    listOr("base-uri", csp.baseUriDomains, "'self'"),
  ].join("; ")
}

/** Prepends our doctype and CSP meta ahead of the app HTML so the parser hoists it before any script runs. */
export function withCspPolicy(html: string, policy: string) {
  return `<!doctype html><meta http-equiv="Content-Security-Policy" content="${policy}">${html}`
}

export const EMPTY_MCP_APP_CSP: McpAppCsp = {
  connectDomains: [],
  resourceDomains: [],
  frameDomains: [],
  baseUriDomains: [],
}

function decodeBase64(blob: string): string | undefined {
  try {
    const binary = atob(blob.trim())
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))

    return new TextDecoder("utf-8", { fatal: true }).decode(bytes)
  } catch {
    return undefined
  }
}

/**
 * Extracts and wraps the HTML document from a `resources/read` result, reading the part matching `uri` (or the
 * first), enforcing the size cap, accepting base64 blobs, and validating `_meta.ui.csp` sources.
 */
export function buildMcpAppDocument(
  content: JsonValue | undefined,
  uri: string,
): { readonly status: "ok"; readonly document: McpAppDocument } | { readonly status: "none" } | { readonly status: "error"; readonly message: string } {
  const record = asRecord(content)
  const data = record?.data === undefined ? undefined : asRecord(record.data)
  const contents = record?.contents ?? data?.contents ?? (Array.isArray(content) ? content : undefined)

  if (!Array.isArray(contents)) return { status: "none" }
  const parts = contents.map((part) => asRecord(part)).filter((part): part is Readonly<Record<string, JsonValue>> => !!part)
  const part = parts.find((entry) => entry.uri === uri) ?? parts[0]

  if (!part) return { status: "none" }
  const mime = typeof part.mimeType === "string" ? part.mimeType : ""

  if (mime && !mime.startsWith("text/html")) return { status: "none" }

  const text = typeof part.text === "string" ? part.text : undefined
  const blob = typeof part.blob === "string" ? part.blob : undefined

  if (text !== undefined && text.length > MCP_APP_MAX_DOC_BYTES) return { status: "error", message: "MCP App document exceeds maximum size." }
  if (blob !== undefined && blob.length > MCP_APP_MAX_DOC_BYTES * 2) return { status: "error", message: "MCP App document exceeds maximum size." }
  const raw = text ?? (blob === undefined ? undefined : decodeBase64(blob))

  if (raw === undefined) return blob === undefined ? { status: "none" } : { status: "error", message: "Invalid base64 document." }
  if (raw.length > MCP_APP_MAX_DOC_BYTES) return { status: "error", message: "MCP App document exceeds maximum size." }

  const meta = asRecord(part._meta)
  const ui = meta?.ui === undefined ? undefined : asRecord(meta.ui)
  const cspRecord = ui?.csp === undefined ? undefined : asRecord(ui.csp)
  const csp: McpAppCsp = {
    connectDomains: filterSources(cspRecord?.connectDomains),
    resourceDomains: filterSources(cspRecord?.resourceDomains),
    frameDomains: filterSources(cspRecord?.frameDomains),
    baseUriDomains: filterSources(cspRecord?.baseUriDomains),
  }
  const border = ui?.prefersBorder !== false

  return { status: "ok", document: { html: withCspPolicy(raw, buildCspPolicy(csp)), border, csp } }
}

/** Strips the tagged-union `"type"` discriminant from each `resources/read` content item. */
export function stripResourceTypes(value: JsonValue | undefined): JsonValue {
  const record = asRecord(value)
  const contents = Array.isArray(record?.contents) ? record.contents : []

  return {
    contents: contents.flatMap((item) => {
      const entry = asRecord(item)

      if (!entry) return []
      const { type: _type, ...rest } = entry

      return [rest]
    }),
  }
}

/** Rounds a reported inline height up and clamps it to the inline view's maximum. */
export function clampHeight(height: number): number | undefined {
  if (!Number.isFinite(height)) return undefined

  return Math.min(MCP_APP_MAX_HEIGHT, Math.max(0, Math.ceil(height)))
}
