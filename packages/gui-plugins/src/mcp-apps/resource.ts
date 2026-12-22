import { buildMcpAppDocument, isUiResource, jsonValue, type McpAppCsp, type McpAppDocument } from "./protocol"

/**
 * The backend contract needed to read a `ui://` MCP resource's HTML. The standard endpoint is tried first, then the
 * experimental alias; a 404/405/501 falls through to the next. Other failures surface the server's error message.
 */
export const MCP_UI_RESOURCE_CONTRACT = {
  read: "GET /api/mcp/resource/read?uri=ui://...&location[directory]=...",
  experimental: "GET /api/experimental/mcp/resource/read?uri=ui://...&location[directory]=...",
} as const

export type McpUiResourceRead =
  | {
      readonly status: "ok"
      readonly html: string
      readonly border: boolean
      readonly csp: McpAppCsp
      readonly document: McpAppDocument
    }
  | { readonly status: "error"; readonly message: string }
  | { readonly status: "unsupported"; readonly required: typeof MCP_UI_RESOURCE_CONTRACT }

function errorMessage(value: unknown, status: number): string {
  const record = jsonValue(value)
  const object = record && typeof record === "object" && !Array.isArray(record) ? record : undefined
  const nested =
    object && "error" in object && object.error && typeof object.error === "object" && !Array.isArray(object.error)
      ? object.error
      : undefined
  const message =
    (nested && "message" in nested && typeof nested.message === "string" ? nested.message : undefined) ??
    (object && "message" in object && typeof object.message === "string" ? object.message : undefined)

  return message ? message : `HTTP ${status}`
}

export async function readUiResource(input: {
  readonly uri: string
  readonly baseUrl?: string
  readonly password?: string
  readonly directory?: string
  readonly fetch?: typeof globalThis.fetch
  readonly signal?: AbortSignal
}): Promise<McpUiResourceRead> {
  if (!isUiResource(input.uri)) return { status: "error", message: "Only ui:// resources can be read" }
  const request = input.fetch ?? globalThis.fetch
  const headers: Record<string, string> = { accept: "application/json" }

  if (input.password) headers.authorization = `Basic ${btoa(`coderrupee:${input.password}`)}`

  const read = async (
    path: string,
  ): Promise<
    | { readonly status: "missing" }
    | { readonly status: "value"; readonly document: McpAppDocument }
    | { readonly status: "error"; readonly message: string }
  > => {
    const target = input.baseUrl ? new URL(path, input.baseUrl.endsWith("/") ? input.baseUrl : `${input.baseUrl}/`) : new URL(path, "http://local.invalid/")

    target.searchParams.set("uri", input.uri)
    if (input.directory) target.searchParams.set("location[directory]", input.directory)

    try {
      const response = await request(input.baseUrl ? target.href : `${target.pathname}${target.search}`, {
        headers,
        signal: input.signal,
      })

      if (response.status === 404 || response.status === 405 || response.status === 501) return { status: "missing" }
      if (!response.ok) {
        let body: unknown
        try {
          body = await response.json()
        } catch {
          body = undefined
        }

        return { status: "error", message: errorMessage(body, response.status) }
      }
      const value: unknown = await response.json()
      const built = buildMcpAppDocument(jsonValue(value), input.uri)

      if (built.status === "error") return { status: "error", message: built.message }
      if (built.status === "none") return { status: "value", document: { html: "", border: true, csp: { connectDomains: [], resourceDomains: [], frameDomains: [], baseUriDomains: [] } } }

      return { status: "value", document: built.document }
    } catch (cause) {
      if (input.signal?.aborted) return { status: "error", message: "Request aborted" }

      return { status: "error", message: cause instanceof Error ? cause.message : String(cause) }
    }
  }

  const standard = await read("api/mcp/resource/read")

  if (standard.status === "value") return ok(standard.document)
  if (standard.status === "error") return { status: "error", message: standard.message }
  const experimental = await read("api/experimental/mcp/resource/read")

  if (experimental.status === "value") return ok(experimental.document)
  if (experimental.status === "error") return { status: "error", message: experimental.message }

  return { status: "unsupported", required: MCP_UI_RESOURCE_CONTRACT }
}

function ok(document: McpAppDocument): McpUiResourceRead {
  return { status: "ok", html: document.html, border: document.border, csp: document.csp, document }
}
