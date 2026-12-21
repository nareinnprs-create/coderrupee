import type { MediaKind } from "./gallery"

/**
 * The backend contract the gallery expects for session assets. The server may implement either endpoint; both are
 * tried in order and a 404/405/501 falls through to the next. Until one exists the gallery works from message content
 * alone and reports the missing contract instead of failing.
 */
export const SESSION_ASSET_CONTRACT = {
  experimental: "GET /api/experimental/session/:sessionID/asset",
  session: "GET /api/session/:sessionID (assets field)",
} as const

export type SessionAsset = {
  readonly id: string
  readonly hash?: string
  readonly sessionID?: string
  readonly kind?: MediaKind
  readonly mime?: string
  readonly name?: string
  readonly uri?: string
  readonly url?: string
  readonly messageID?: string
  readonly turnID?: string
  readonly time?: number
  readonly size?: number
  readonly description?: string
  readonly generated?: boolean
}

export type SessionAssetFetchResult =
  | { readonly status: "ok"; readonly assets: readonly SessionAsset[] }
  | { readonly status: "unsupported"; readonly required: typeof SESSION_ASSET_CONTRACT }

function mediaKindValue(value: string | undefined): MediaKind | undefined {
  switch (value) {
    case "audio":
    case "video":
    case "document":
    case "image":
    case "other":
      return value
    default:
      return undefined
  }
}

function objectRecord(value: unknown): Readonly<Record<string, unknown>> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined

  return Object.fromEntries(Object.entries(value))
}

/** Normalizes the response shapes the asset endpoints may return into session assets. */
export function parseSessionAssets(value: unknown): SessionAsset[] {
  const list = assetList(value)

  return list.flatMap((item, index) => {
    const record = objectRecord(item)

    if (!record) return []
    const hash = stringField(record, "hash")
    const id = stringField(record, "id") ?? hash ?? `asset-${index + 1}`
    const kind = mediaKindValue(stringField(record, "kind"))
    const mime = stringField(record, "mime") ?? stringField(record, "mimeType")
    const uri = stringField(record, "uri")
    const url = stringField(record, "url")
    const name = stringField(record, "name")

    if (!uri && !url && !mime && !name) return []
    const size = typeof record.bytes === "number" ? record.bytes : typeof record.size === "number" ? record.size : undefined

    return [
      {
        id,
        ...(hash ? { hash } : {}),
        ...(stringField(record, "sessionID") ? { sessionID: stringField(record, "sessionID") } : {}),
        ...(kind ? { kind } : {}),
        ...(mime ? { mime } : {}),
        ...(name ? { name } : {}),
        ...(uri ? { uri } : {}),
        ...(url ? { url } : {}),
        ...(stringField(record, "messageID") ? { messageID: stringField(record, "messageID") } : {}),
        ...(stringField(record, "turnID") ? { turnID: stringField(record, "turnID") } : {}),
        ...(typeof record.time === "number" ? { time: record.time } : {}),
        ...(size !== undefined ? { size } : {}),
        ...(stringField(record, "description") ? { description: stringField(record, "description") } : {}),
        ...(typeof record.generated === "boolean" ? { generated: record.generated } : {}),
      },
    ]
  })
}

function assetList(value: unknown): unknown[] {
  if (Array.isArray(value)) return value
  const record = objectRecord(value)

  if (!record) return []
  if (Array.isArray(record.assets)) return record.assets
  if (Array.isArray(record.data)) return record.data
  const data = objectRecord(record.data)

  if (data && Array.isArray(data.assets)) return data.assets
  if (data && Array.isArray(data.data)) return data.data

  return []
}

function stringField(record: Readonly<Record<string, unknown>>, key: string) {
  const value = record[key]

  return typeof value === "string" && value.length > 0 ? value : undefined
}

/**
 * Fetches a session's assets, tolerating servers without the endpoint. `fetch` and `baseUrl` are injectable for tests
 * and for windows whose server needs Basic auth (`password`).
 */
export async function fetchSessionAssets(input: {
  readonly sessionID: string
  readonly directory?: string
  readonly baseUrl?: string
  readonly password?: string
  readonly fetch?: typeof globalThis.fetch
  readonly signal?: AbortSignal
}): Promise<SessionAssetFetchResult> {
  const request = input.fetch ?? globalThis.fetch
  const headers: Record<string, string> = { accept: "application/json" }

  if (input.password) headers.authorization = `Basic ${btoa(`coderrupee:${input.password}`)}`

  const url = (path: string) => {
    if (!input.baseUrl) return path
    const target = new URL(path, input.baseUrl.endsWith("/") ? input.baseUrl : `${input.baseUrl}/`)

    if (input.directory) target.searchParams.set("location[directory]", input.directory)

    return target.href
  }
  const read = async (path: string) => {
    try {
      const response = await request(url(path), { headers, signal: input.signal })

      if (response.status === 404 || response.status === 405 || response.status === 501) return "missing" as const
      if (!response.ok) return "missing" as const

      return parseSessionAssets(await response.json())
    } catch {
      return "missing" as const
    }
  }

  const experimental = await read(`api/experimental/session/${encodeURIComponent(input.sessionID)}/asset`)

  if (experimental !== "missing") return { status: "ok", assets: experimental }

  const session = await read(`api/session/${encodeURIComponent(input.sessionID)}`)

  if (session !== "missing") return { status: "ok", assets: session }

  return { status: "unsupported", required: SESSION_ASSET_CONTRACT }
}

/** Whether an asset URI is a server-relative path that needs the authenticated blob fetch. */
export function assetRequestPath(uri: string | undefined): string | undefined {
  if (!uri) return undefined
  if (uri.startsWith("/")) return uri

  return undefined
}

/** Resolves a relative asset path against the server URL. */
export function resolveAssetUrl(uri: string, baseUrl: string | undefined): string {
  if (!baseUrl || !uri.startsWith("/")) return uri
  if (!URL.canParse(baseUrl)) return uri

  return new URL(uri, baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`).href
}
