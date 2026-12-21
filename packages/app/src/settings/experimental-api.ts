import { authTokenFromCredentials } from "@/runtime/server/api"

export type ExperimentalHttp = { url: string; password?: string }

export class ExperimentalApiError extends Error {
  status: number
  unsupported: boolean

  constructor(message: string, status: number, unsupported = false) {
    super(message)
    this.name = "ExperimentalApiError"
    this.status = status
    this.unsupported = unsupported
  }
}

export function isUnsupportedError(error: unknown) {
  return error instanceof ExperimentalApiError && error.unsupported
}

export type AutomationTriggerType = "cron" | "every" | "at" | "event"

export type AutomationTrigger = {
  type: AutomationTriggerType
  cron?: string
  tz?: string
  every?: string
  at?: string
  server?: string
  event?: string
  args?: unknown
}

export type AutomationAction = {
  type: "prompt" | "code" | "shell"
  prompt?: string
  session?: string
  agent?: string
  code?: string
  command?: string
  timeout?: number
}

export type AutomationAuditEntry = {
  at?: number | string
  outcome?: string
  action?: string
  detail?: string
}

export type AutomationInfo = {
  id: string
  sessionID?: string
  name?: string
  enabled?: boolean
  trigger?: AutomationTrigger
  tz?: string
  action?: AutomationAction
  status?: string
  nextDueAt?: number
  runCount?: number
  running?: boolean
  lastOutcome?: string
  lastOutput?: string
  timeout?: number
  expires?: number | string
  audit?: AutomationAuditEntry[]
}

export type AutomationInput = {
  name: string
  enabled?: boolean
  trigger: AutomationTrigger
  action: AutomationAction
}

export type SecretScope = "global" | "project"

export type SecretEntry = {
  id?: string
  name: string
  scope?: SecretScope
  projectID?: string
  masked?: string
  bytes?: number
  updatedAt?: number
  createdAt?: number
}

export type SecretSetInput = {
  name: string
  value: string
  scope: SecretScope
  projectID?: string
}

export type SecretRemoveInput = {
  secretID: string
}

export type PushPlatform = "android" | "ios" | "web" | "desktop"
export type PushBellLevel = "all" | "attention" | "none"

export type PushSettings = {
  paused?: boolean
  pausedUntil?: number
}

export type PushDevice = {
  id: string
  name?: string
  platform?: string
  token?: string
  endpoint?: string
  lastSeenAt?: number
  createdAt?: number
  updatedAt?: number
  time?: { created?: number; updated?: number }
  sessions?: string[]
}

export type PushState = {
  settings: PushSettings
  devices: PushDevice[]
  sessions: string[]
}

export type SessionContextUsage = {
  messages: number
  tokens: {
    input: number
    output: number
    reasoning: number
    cache: { read: number; write: number }
  }
  contextTokens: number
  cost: number
}

type Attempt = { method?: string; path: string; body?: unknown }

const UNSUPPORTED_STATUSES = new Set([404, 405, 501])

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined
}

function list(value: unknown, ...keys: string[]): unknown[] {
  if (Array.isArray(value)) return value

  const root = record(value)

  if (!root) return []

  for (const key of [...keys, "data", "items"]) {
    const candidate = root[key]

    if (Array.isArray(candidate)) return candidate
  }

  return []
}

function text(value: unknown) {
  return typeof value === "string" ? value : undefined
}

function number(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined
}

function boolean(value: unknown) {
  return typeof value === "boolean" ? value : undefined
}

function normalizeTrigger(value: unknown): AutomationTrigger | undefined {
  const raw = record(value)

  if (!raw) return undefined
  const type = text(raw.type)

  if (type !== "cron" && type !== "every" && type !== "at" && type !== "event") return undefined

  return {
    type,
    cron: text(raw.cron),
    tz: text(raw.tz),
    every: text(raw.every),
    at: text(raw.at),
    server: text(raw.server),
    event: text(raw.event),
    args: raw.args,
  }
}

function normalizeAction(value: unknown): AutomationAction | undefined {
  const raw = record(value)

  if (!raw) return undefined
  const type = text(raw.type)

  if (type !== "prompt" && type !== "code" && type !== "shell") return undefined

  return {
    type,
    prompt: text(raw.prompt),
    session: text(raw.session),
    agent: text(raw.agent),
    code: text(raw.code),
    command: text(raw.command),
    timeout: number(raw.timeout),
  }
}

function normalizeAudit(value: unknown): AutomationAuditEntry | undefined {
  const raw = record(value)

  if (!raw) return undefined

  return {
    at: typeof raw.at === "number" || typeof raw.at === "string" ? raw.at : undefined,
    outcome: text(raw.outcome),
    action: text(raw.action),
    detail: text(raw.detail),
  }
}

export function normalizeAutomation(value: unknown): AutomationInfo | undefined {
  const raw = record(value)

  if (!raw) return undefined
  const id = text(raw.id) ?? text(raw.automationID) ?? text(raw.scheduleID)

  if (!id) return undefined
  const status = text(raw.status)
  const sessionID = text(raw.sessionID)
  const action = normalizeAction(raw.action)

  if (action?.type === "prompt" && !action.session && sessionID) action.session = sessionID

  return {
    id,
    sessionID: sessionID ?? action?.session,
    name: text(raw.name),
    enabled: boolean(raw.enabled) ?? (status ? status === "active" : undefined),
    trigger: normalizeTrigger(raw.trigger ?? raw.when),
    tz: text(raw.tz),
    action,
    status,
    nextDueAt: number(raw.nextDueAt),
    runCount: number(raw.runCount),
    running: boolean(raw.running),
    lastOutcome: text(raw.lastOutcome),
    lastOutput: text(raw.lastOutput),
    timeout: number(raw.timeout),
    expires: typeof raw.expires === "number" || typeof raw.expires === "string" ? raw.expires : undefined,
    audit: Array.isArray(raw.audit)
      ? raw.audit.map(normalizeAudit).filter((entry): entry is AutomationAuditEntry => entry !== undefined)
      : undefined,
  }
}

export function normalizeAutomations(value: unknown): AutomationInfo[] {
  return list(value, "automations", "schedules")
    .map(normalizeAutomation)
    .filter((item): item is AutomationInfo => item !== undefined)
}

/** Secrets are write-only: values in a list response are discarded, never kept or displayed. */
export function normalizeSecrets(value: unknown, scope?: SecretScope, projectID?: string): SecretEntry[] {
  return list(value, "secrets")
    .flatMap((item): SecretEntry[] => {
      if (typeof item === "string") return item ? [{ name: item, scope, projectID }] : []
      const raw = record(item)

      if (!raw) return []
      const name = text(raw.name) ?? text(raw.key)

      if (!name) return []
      const time = record(raw.time)

      return [
        {
          id: text(raw.id) ?? text(raw.secretID),
          name,
          scope: text(raw.scope) === "project" ? "project" : text(raw.scope) === "global" ? "global" : scope,
          projectID: text(raw.projectID) ?? text(raw.projectId) ?? projectID,
          masked: text(raw.masked),
          bytes: number(raw.bytes),
          updatedAt: number(time?.updated) ?? number(raw.updatedAt) ?? number(raw.updated),
          createdAt: number(time?.created) ?? number(raw.createdAt) ?? number(raw.created),
        },
      ]
    })
    .toSorted((a, b) => a.name.localeCompare(b.name))
}

function normalizeDevice(value: unknown): PushDevice | undefined {
  const raw = record(value)

  if (!raw) return undefined
  const id = text(raw.id) ?? text(raw.deviceID)

  if (!id) return undefined
  const time = record(raw.time)
  const created = number(time?.created) ?? number(raw.createdAt) ?? number(raw.created)
  const updated = number(time?.updated) ?? number(raw.updatedAt) ?? number(raw.updated) ?? number(raw.lastSeenAt)

  return {
    id,
    name: text(raw.name),
    platform: text(raw.platform),
    token: text(raw.token),
    endpoint: text(raw.endpoint),
    lastSeenAt: updated,
    createdAt: created,
    updatedAt: updated,
    time: created !== undefined || updated !== undefined ? { created, updated } : undefined,
    sessions: Array.isArray(raw.sessions)
      ? raw.sessions.filter((item): item is string => typeof item === "string")
      : undefined,
  }
}

function normalizeSessionBell(value: unknown): string | undefined {
  if (typeof value === "string") return value || undefined
  const raw = record(value)

  if (!raw) return undefined

  return text(raw.sessionID) ?? text(raw.sessionId) ?? text(raw.id)
}

export function normalizePushState(value: unknown): PushState {
  const root = record(value)
  const data = record(root?.data) ?? root
  const settingsRaw = record(data?.settings) ?? data

  return {
    settings: {
      paused: boolean(settingsRaw?.paused),
      pausedUntil: number(settingsRaw?.until) ?? number(settingsRaw?.pausedUntil),
    },
    devices: list(data?.devices ?? data, "devices")
      .map(normalizeDevice)
      .filter((item): item is PushDevice => item !== undefined),
    sessions: list(data?.sessions ?? data, "sessions").flatMap((item) => {
      const sessionID = normalizeSessionBell(item)

      return sessionID ? [sessionID] : []
    }),
  }
}

export function normalizeContextUsage(value: unknown): SessionContextUsage | undefined {
  const root = record(value)
  const data = record(root?.data) ?? root

  if (!data) return undefined
  const tokens = record(data.tokens)
  const cache = record(tokens?.cache)

  return {
    messages: number(data.messages) ?? 0,
    tokens: {
      input: number(tokens?.input) ?? 0,
      output: number(tokens?.output) ?? 0,
      reasoning: number(tokens?.reasoning) ?? 0,
      cache: {
        read: number(cache?.read) ?? 0,
        write: number(cache?.write) ?? 0,
      },
    },
    contextTokens: number(data.contextTokens) ?? 0,
    cost: number(data.cost) ?? 0,
  }
}

export function normalizeContextRaw(value: unknown): unknown[] {
  const root = record(value)

  return list(root?.data ?? value, "messages")
}

function normalizePushPlatform(value: string | undefined): PushPlatform {
  if (value === "android" || value === "ios" || value === "desktop") return value

  return "web"
}

function pushRegisterBody(input: { name?: string; platform?: string; token?: string; endpoint?: string }) {
  return {
    platform: normalizePushPlatform(input.platform),
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.token !== undefined ? { token: input.token } : {}),
    ...(input.endpoint !== undefined ? { endpoint: input.endpoint } : {}),
  }
}

function pushDevicePatchBody(input: { name?: string; platform?: string; token?: string; endpoint?: string }) {
  return {
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.platform !== undefined ? { platform: normalizePushPlatform(input.platform) } : {}),
    ...(input.token !== undefined ? { token: input.token } : {}),
    ...(input.endpoint !== undefined ? { endpoint: input.endpoint } : {}),
  }
}

function automationTriggerBody(trigger: AutomationTrigger) {
  if (trigger.type === "event") {
    return {
      type: "event" as const,
      server: trigger.server ?? "local",
      event: trigger.event,
      ...(trigger.args !== undefined ? { args: trigger.args } : {}),
    }
  }

  const base = { type: trigger.type, ...(trigger.tz !== undefined ? { tz: trigger.tz } : {}) }

  if (trigger.type === "cron") return { ...base, cron: trigger.cron }
  if (trigger.type === "every") return { ...base, every: trigger.every }
  return { ...base, at: trigger.at }
}

function automationActionBody(action: AutomationAction) {
  if (action.type === "prompt") {
    return {
      type: "prompt" as const,
      prompt: action.prompt ?? "",
      ...(action.agent ? { agent: action.agent } : {}),
      ...(action.session ? { session: action.session } : {}),
    }
  }

  if (action.type === "shell") {
    return {
      type: "shell" as const,
      command: action.command ?? "",
      ...(action.timeout !== undefined ? { timeout: action.timeout } : {}),
    }
  }

  return {
    type: "code" as const,
    code: action.code ?? "",
    ...(action.timeout !== undefined ? { timeout: action.timeout } : {}),
  }
}

export function automationCreateBody(input: AutomationInput) {
  return {
    ...(input.action.session ? { sessionID: input.action.session } : {}),
    ...(input.name ? { name: input.name } : {}),
    trigger: automationTriggerBody(input.trigger),
    action: automationActionBody(input.action),
  }
}

export function automationUpdateBody(input: Partial<AutomationInput>) {
  return {
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.trigger !== undefined ? { trigger: automationTriggerBody(input.trigger) } : {}),
    ...(input.action !== undefined ? { action: automationActionBody(input.action) } : {}),
  }
}

function errorMessage(payload: unknown, fallback: string) {
  const root = record(payload)
  const nested = record(root?.data)
  const message =
    text(root?.message) ?? text(nested?.message) ?? text(root?.error) ?? text(nested?.error) ?? text(root?.detail)

  return message || fallback
}

export function createExperimentalClient(options: {
  http: () => ExperimentalHttp | undefined
  fetch?: typeof globalThis.fetch
}) {
  const request = async <T>(attempts: Attempt[], signal?: AbortSignal): Promise<T> => {
    const http = options.http()

    if (!http) throw new ExperimentalApiError("", 0)

    const fetcher = options.fetch ?? globalThis.fetch
    let lastError: ExperimentalApiError | undefined

    for (const attempt of attempts) {
      const base = http.url.replace(/\/+$/, "")
      const headers: Record<string, string> = { Accept: "application/json" }

      if (http.password) headers.Authorization = `Basic ${authTokenFromCredentials({ password: http.password })}`
      if (attempt.body !== undefined) headers["Content-Type"] = "application/json"

      const response = await fetcher(`${base}${attempt.path}`, {
        method: attempt.method ?? "GET",
        headers,
        body: attempt.body === undefined ? undefined : JSON.stringify(attempt.body),
        signal,
      })
      const body = await response.text().catch(() => "")
      let payload: unknown

      if (body) {
        try {
          payload = JSON.parse(body)
        } catch {
          payload = undefined
        }
      }

      if (response.ok) return payload as T
      const unsupported = UNSUPPORTED_STATUSES.has(response.status)
      const error = new ExperimentalApiError(
        errorMessage(payload, body || response.statusText || ""),
        response.status,
        unsupported,
      )

      if (!unsupported) throw error
      lastError = error
    }

    throw lastError ?? new ExperimentalApiError("", 0, true)
  }

  const id = (value: string) => encodeURIComponent(value)
  const query = (params: Record<string, string | undefined>) => {
    const search = new URLSearchParams()

    Object.entries(params).forEach(([key, value]) => {
      if (value) search.set(key, value)
    })
    const value = search.toString()

    return value ? `?${value}` : ""
  }

  return {
    request,
    automations: {
      list: (signal?: AbortSignal) =>
        request<unknown>([{ path: "/api/automation" }], signal).then(normalizeAutomations),
      get: (automationID: string, signal?: AbortSignal) =>
        request<unknown>([{ path: `/api/automation/${id(automationID)}` }], signal).then(normalizeAutomation),
      create: (input: AutomationInput) =>
        request<unknown>([{ method: "POST", path: "/api/automation", body: automationCreateBody(input) }]).then(
          normalizeAutomation,
        ),
      update: (automationID: string, input: Partial<AutomationInput>) =>
        request<unknown>([
          { method: "PATCH", path: `/api/automation/${id(automationID)}`, body: automationUpdateBody(input) },
        ]).then(normalizeAutomation),
      remove: (automationID: string) =>
        request<unknown>([{ method: "DELETE", path: `/api/automation/${id(automationID)}` }]),
      pause: (automationID: string) =>
        request<unknown>([{ method: "POST", path: `/api/automation/${id(automationID)}/pause` }]).then(
          normalizeAutomation,
        ),
      resume: (automationID: string) =>
        request<unknown>([{ method: "POST", path: `/api/automation/${id(automationID)}/resume` }]).then(
          normalizeAutomation,
        ),
      run: (automationID: string) =>
        request<unknown>([{ method: "POST", path: `/api/automation/${id(automationID)}/run` }]).then(
          normalizeAutomation,
        ),
    },
    secrets: {
      list: (scope: SecretScope, projectID?: string, signal?: AbortSignal) =>
        request<unknown>([{ path: `/api/secret${query({ scope, projectID })}` }], signal).then((value) =>
          normalizeSecrets(value, scope, projectID),
        ),
      set: (input: SecretSetInput) =>
        request<unknown>([
          {
            method: "PUT",
            path: "/api/secret",
            body: {
              name: input.name,
              value: input.value,
              scope: input.scope,
              ...(input.projectID ? { projectID: input.projectID } : {}),
            },
          },
        ]),
      remove: (input: SecretRemoveInput) =>
        request<unknown>([{ method: "DELETE", path: `/api/secret/${id(input.secretID)}` }]),
    },
    push: {
      get: (signal?: AbortSignal) =>
        request<unknown>([{ path: "/api/experimental/push" }], signal).then(normalizePushState),
      settingsSet: (input: PushSettings) =>
        request<unknown>([
          {
            method: "PUT",
            path: "/api/experimental/push/settings",
            body: { paused: input.paused ?? false, until: input.pausedUntil },
          },
        ]),
      deviceRegister: (input: { name?: string; platform?: string; token?: string; endpoint?: string }) =>
        request<unknown>([
          { method: "POST", path: "/api/experimental/push/device", body: pushRegisterBody(input) },
        ]).then((value) => normalizeDevice(value)),
      deviceUpdate: (input: { id: string; name?: string; platform?: string; token?: string; endpoint?: string }) =>
        request<unknown>([
          {
            method: "PATCH",
            path: `/api/experimental/push/device/${id(input.id)}`,
            body: pushDevicePatchBody(input),
          },
        ]).then((value) => normalizeDevice(value)),
      deviceRemove: (deviceID: string) =>
        request<unknown>([{ method: "DELETE", path: `/api/experimental/push/device/${id(deviceID)}` }]),
      deviceSessionSet: (input: { deviceID: string; sessionID: string; level: PushBellLevel; until?: number }) =>
        request<unknown>([
          {
            method: "PUT",
            path: `/api/experimental/push/device/${id(input.deviceID)}/session/${id(input.sessionID)}`,
            body: { level: input.level, until: input.until },
          },
        ]),
      deviceSessionRemove: (input: { deviceID: string; sessionID: string }) =>
        request<unknown>([
          {
            method: "DELETE",
            path: `/api/experimental/push/device/${id(input.deviceID)}/session/${id(input.sessionID)}`,
          },
        ]),
      sessionSet: (input: { sessionID: string; level: PushBellLevel; until?: number }) =>
        request<unknown>([
          {
            method: "PUT",
            path: `/api/experimental/push/session/${id(input.sessionID)}`,
            body: { level: input.level, until: input.until },
          },
        ]),
      sessionRemove: (input: { sessionID: string }) =>
        request<unknown>([{ method: "DELETE", path: `/api/experimental/push/session/${id(input.sessionID)}` }]),
    },
    session: {
      contextUsage: (sessionID: string, signal?: AbortSignal) =>
        request<unknown>([{ path: `/api/experimental/session/${id(sessionID)}/context/usage` }], signal).then(
          normalizeContextUsage,
        ),
      contextRaw: (sessionID: string, signal?: AbortSignal) =>
        request<unknown>([{ path: `/api/experimental/session/${id(sessionID)}/context/raw` }], signal).then(
          normalizeContextRaw,
        ),
    },
    config: {
      update: (patch: unknown) =>
        request<unknown>([
          { method: "PATCH", path: "/api/experimental/config", body: patch },
          { method: "PATCH", path: "/api/config", body: patch },
        ]),
    },
  }
}

export type ExperimentalClient = ReturnType<typeof createExperimentalClient>
