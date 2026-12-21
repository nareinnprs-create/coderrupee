/**
 * Backend contract for the experimental local push registry. Delivery to another device needs an external relay
 * configured on the server; this registry stores local devices, per-session bells and global pause settings.
 */
export const PUSH_CONTRACT = {
  state: "GET /api/experimental/push",
  devices: "POST /api/experimental/push/device; PATCH/DELETE /api/experimental/push/device/:id",
  sessions: "PUT/DELETE /api/experimental/push/session/:sessionID",
  settings: "PUT /api/experimental/push/settings",
} as const

export type PushPlatform = "android" | "ios" | "web" | "desktop"

export type PushBellLevel = "all" | "attention" | "none"

export type PushDevice = {
  readonly id: string
  readonly platform: PushPlatform
  readonly token?: string
  readonly endpoint?: string
  readonly name?: string
  readonly created?: number
  readonly updated?: number
}

export type PushSessionBell = {
  readonly sessionID: string
  readonly level: PushBellLevel
  readonly until?: number
}

export type PushSettings = {
  readonly paused: boolean
  readonly until?: number
}

export type PushState = {
  readonly devices: readonly PushDevice[]
  readonly sessions: readonly PushSessionBell[]
  readonly settings: PushSettings
}

export type PushRegisterInput = {
  readonly platform: PushPlatform
  readonly token?: string
  readonly endpoint?: string
  readonly name?: string
}

export type PushDevicePatch = {
  readonly token?: string
  readonly endpoint?: string
  readonly name?: string
  readonly platform?: PushPlatform
}

export type PushResult<T> =
  | { readonly status: "ok"; readonly value: T }
  | { readonly status: "unsupported"; readonly required: typeof PUSH_CONTRACT }
  | { readonly status: "error"; readonly message: string }

export type PushRequestOptions = {
  readonly baseUrl?: string
  readonly password?: string
  readonly fetch?: typeof globalThis.fetch
  readonly signal?: AbortSignal
}

type Fetch = typeof globalThis.fetch

function objectRecord(value: unknown): Readonly<Record<string, unknown>> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined

  return Object.fromEntries(Object.entries(value))
}

function stringField(record: Readonly<Record<string, unknown>>, key: string) {
  const value = record[key]

  return typeof value === "string" && value.length > 0 ? value : undefined
}

function timeField(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value
  if (typeof value === "string" && value.length > 0) {
    const parsed = Date.parse(value)

    return Number.isFinite(parsed) ? parsed : undefined
  }

  return undefined
}

function platformValue(value: unknown): PushPlatform {
  return value === "android" || value === "ios" || value === "desktop" ? value : "web"
}

function levelValue(value: unknown): PushBellLevel {
  return value === "all" || value === "none" ? value : "attention"
}

function parseDevice(value: unknown, index: number): PushDevice | undefined {
  const record = objectRecord(value)

  if (!record) return undefined
  const id = stringField(record, "id") ?? `device-${index + 1}`
  const time = objectRecord(record.time)
  const created = timeField(time?.created) ?? timeField(record.created)
  const updated = timeField(time?.updated) ?? timeField(record.updated)
  const token = stringField(record, "token")
  const endpoint = stringField(record, "endpoint")
  const name = stringField(record, "name")

  return {
    id,
    platform: platformValue(record.platform),
    ...(token ? { token } : {}),
    ...(endpoint ? { endpoint } : {}),
    ...(name ? { name } : {}),
    ...(created === undefined ? {} : { created }),
    ...(updated === undefined ? {} : { updated }),
  }
}

function parseBell(value: unknown): PushSessionBell | undefined {
  const record = objectRecord(value)

  if (!record) return undefined
  const sessionID = stringField(record, "sessionID") ?? stringField(record, "sessionId") ?? stringField(record, "id")

  if (!sessionID) return undefined
  const until = timeField(record.until)

  return { sessionID, level: levelValue(record.level), ...(until === undefined ? {} : { until }) }
}

function parseSettings(value: unknown): PushSettings {
  const record = objectRecord(value)
  const until = timeField(record?.until)

  return { paused: record?.paused === true, ...(until === undefined ? {} : { until }) }
}

function stateRecord(value: unknown): Readonly<Record<string, unknown>> | undefined {
  const record = objectRecord(value)

  if (!record) return undefined
  const data = record.data

  return objectRecord(data) ?? record
}

/** Normalizes `Push.State` (or a Location.response wrapper around it). */
export function parsePushState(value: unknown): PushState {
  const record = stateRecord(value)

  if (!record) return { devices: [], sessions: [], settings: { paused: false } }
  const devices = Array.isArray(record.devices)
    ? record.devices.flatMap((item, index) => {
        const device = parseDevice(item, index)

        return device ? [device] : []
      })
    : []
  const sessions = Array.isArray(record.sessions)
    ? record.sessions.flatMap((item) => {
        const bell = parseBell(item)

        return bell ? [bell] : []
      })
    : []

  return { devices, sessions, settings: parseSettings(record.settings) }
}

function unwrapData(value: unknown): unknown {
  const record = objectRecord(value)

  if (record && "data" in record && record.data !== undefined) return record.data

  return value
}

function errorMessage(value: unknown, status: number): string {
  const record = objectRecord(value)
  const nested = objectRecord(record?.error)
  const message = stringField(nested ?? {}, "message") ?? stringField(record ?? {}, "message")

  return message ?? `HTTP ${status}`
}

async function attempt(
  options: PushRequestOptions,
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  path: string,
  body?: unknown,
): Promise<PushResult<unknown>> {
  const fetchImpl: Fetch = options.fetch ?? globalThis.fetch
  const target = options.baseUrl
    ? new URL(path, options.baseUrl.endsWith("/") ? options.baseUrl : `${options.baseUrl}/`)
    : new URL(path, "http://local.invalid/")
  const headers: Record<string, string> = { accept: "application/json" }
  if (options.password) headers.authorization = `Basic ${btoa(`coderrupee:${options.password}`)}`
  if (body !== undefined) headers["content-type"] = "application/json"

  try {
    const response = await fetchImpl(options.baseUrl ? target.href : `${target.pathname}${target.search}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: options.signal,
    })

    if (response.status === 404 || response.status === 405 || response.status === 501) {
      return { status: "unsupported", required: PUSH_CONTRACT }
    }
    if (!response.ok) {
      let value: unknown
      try {
        value = await response.json()
      } catch {
        value = undefined
      }

      return { status: "error", message: errorMessage(value, response.status) }
    }
    if (response.status === 204) return { status: "ok", value: undefined }
    const text = await response.text()
    if (!text) return { status: "ok", value: undefined }
    try {
      return { status: "ok", value: unwrapData(JSON.parse(text) as unknown) }
    } catch {
      return { status: "ok", value: text }
    }
  } catch (cause) {
    return { status: "error", message: cause instanceof Error ? cause.message : String(cause) }
  }
}

async function call(
  options: PushRequestOptions,
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  paths: readonly string[],
  body?: unknown,
): Promise<PushResult<unknown>> {
  for (const path of paths) {
    const result = await attempt(options, method, path, body)

    if (result.status !== "unsupported") return result
  }

  return { status: "unsupported", required: PUSH_CONTRACT }
}

export async function getPushState(options: PushRequestOptions): Promise<PushResult<PushState>> {
  const result = await call(options, "GET", ["api/experimental/push", "api/experimental/push/state"])

  if (result.status !== "ok") return result

  return { status: "ok", value: parsePushState(result.value) }
}

export async function registerPushDevice(
  options: PushRequestOptions & { readonly input: PushRegisterInput },
): Promise<PushResult<PushDevice | undefined>> {
  const variants: readonly (readonly ["POST" | "PUT", string])[] = [
    ["POST", "api/experimental/push/device"],
    ["PUT", "api/experimental/push/device"],
    ["POST", "api/experimental/push/devices"],
  ]
  let result: PushResult<unknown> = { status: "unsupported", required: PUSH_CONTRACT }

  for (const [method, path] of variants) {
    result = await attempt(options, method, path, options.input)
    if (result.status !== "unsupported") break
  }
  if (result.status !== "ok") return result
  const record = objectRecord(result.value)
  const parsed = record ? parseDevice(record, 0) : undefined

  return { status: "ok", value: parsed }
}

export async function updatePushDevice(
  options: PushRequestOptions & { readonly id: string; readonly patch: PushDevicePatch },
): Promise<PushResult<unknown>> {
  const id = encodeURIComponent(options.id)
  const paths = [`api/experimental/push/device/${id}`, `api/experimental/push/devices/${id}`]
  const patched = await call(options, "PATCH", paths, options.patch)

  if (patched.status !== "unsupported") return patched

  return call(options, "PUT", paths, options.patch)
}

export async function removePushDevice(
  options: PushRequestOptions & { readonly id: string },
): Promise<PushResult<unknown>> {
  const id = encodeURIComponent(options.id)

  return call(options, "DELETE", [`api/experimental/push/device/${id}`, `api/experimental/push/devices/${id}`])
}

export async function setPushSettings(
  options: PushRequestOptions & { readonly settings: PushSettings },
): Promise<PushResult<unknown>> {
  return call(options, "PUT", ["api/experimental/push/settings"], options.settings)
}

export async function setPushSessionBell(
  options: PushRequestOptions & { readonly sessionID: string; readonly level: PushBellLevel; readonly until?: number },
): Promise<PushResult<unknown>> {
  const id = encodeURIComponent(options.sessionID)

  return call(
    options,
    "PUT",
    [`api/experimental/push/session/${id}`, `api/experimental/push/sessions/${id}`],
    { level: options.level, ...(options.until === undefined ? {} : { until: options.until }) },
  )
}

export async function removePushSessionBell(
  options: PushRequestOptions & { readonly sessionID: string },
): Promise<PushResult<unknown>> {
  const id = encodeURIComponent(options.sessionID)

  return call(options, "DELETE", [
    `api/experimental/push/session/${id}`,
    `api/experimental/push/sessions/${id}`,
  ])
}
