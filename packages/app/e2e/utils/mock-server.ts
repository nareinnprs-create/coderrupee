import type { Page, Route } from "@playwright/test"
import { liveEventStream } from "./event-stream"

const emptyList = new Set(["/skill", "/command", "/lsp", "/formatter", "/vcs/status", "/vcs/diff"])
const emptyObject = new Set(["/global/config", "/config", "/provider/auth", "/mcp", "/experimental/resource"])

export interface MockServerConfig {
  protocol?: "v1" | "v2"
  provider: unknown | (() => unknown)
  integrationMethods?: Record<string, unknown[]>
  onConnectKey?: (input: { integrationID: string; body: unknown }) => void
  onInstanceDispose?: () => void
  directory: string
  project: unknown
  sessions: ({ id: string } & Record<string, unknown>)[]
  pageMessages: (sessionId: string, limit: number, before?: string) => { items: unknown[]; cursor?: string }
  vcsDiff?: unknown[]
  messageDelay?: number
  beforeMessagesResponse?: (input: { sessionID: string; before?: string }) => Promise<void>
  onMessages?: (input: { sessionID: string; before?: string; phase: "start" | "end" }) => void
  message?: (sessionID: string, messageID: string) => unknown
  onMessage?: (input: { sessionID: string; messageID: string }) => void
  events?: () => unknown[]
  eventRetry?: number
  /** Serves the event stream from a real socket, so the connection stays open; use `liveEventStream()` to start it. */
  liveEvents?: boolean
  todos?: (sessionID: string) => unknown[]
  permissions?: unknown[] | (() => unknown[])
  questions?: unknown[] | (() => unknown[])
  fileList?: (path: string) => unknown | Promise<unknown>
  fileContent?: (path: string) => unknown | Promise<unknown>
  findFiles?: (input: { query: string; dirs?: string; limit?: number }) => unknown | Promise<unknown>
  sessionStatus?: Record<string, unknown> | (() => Record<string, unknown>)
}

export async function mockCoderRupeeServer(page: Page, config: MockServerConfig) {
  const cursors = new Map<string, string>()
  let nextCursor = 0
  const staticRoutes: Record<string, unknown> = {
    "/path": {
      state: config.directory,
      config: config.directory,
      worktree: config.directory,
      directory: config.directory,
      home: "C:/CoderRupee",
    },
    "/project": [config.project],
    "/project/current": config.project,
    "/agent": [{ name: "build", mode: "primary" }],
    "/vcs": { branch: "main", default_branch: "main" },
    "/session": config.sessions,
  }

  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url())
    const targetPort = process.env.PLAYWRIGHT_SERVER_PORT ?? "4096"
    const appPort = new URL(
      process.env.PLAYWRIGHT_BASE_URL ?? `http://127.0.0.1:${process.env.PLAYWRIGHT_PORT ?? "3000"}`,
    ).port
    if (url.port !== targetPort && url.port !== appPort) return route.fallback()

    const path = url.pathname
    if (path === "/global/event" || path === "/event" || path === "/api/event") {
      // A spec that needs a stable connection serves the stream itself; the request goes to that socket.
      if (config.liveEvents) return route.continue({ url: `${liveEventStream().url()}${path}${url.search}` })

      const events = config.events?.()
      return sse(
        route,
        path === "/api/event"
          ? [{ id: "evt_mock_connected", type: "server.connected", data: {} }, ...(events?.map(currentEvent) ?? [])]
          : [
              ...(path === "/global/event"
                ? [{ payload: { id: "evt_mock_connected", type: "server.connected", properties: {} } }]
                : []),
              ...(events ?? []),
            ],
        config.eventRetry,
      )
    }
    if (path === "/global/health")
      return config.protocol === "v2" ? json(route, {}, undefined, 404) : json(route, { healthy: true })
    if (path === "/api/health" && config.protocol === "v2")
      return json(route, { healthy: true, version: "2.0.0", pid: 1 })
    if (path === "/experimental/capabilities") return json(route, { backgroundSubagents: true })
    if (path === "/api/info")
      return json(route, {
        version: "2.0.0",
        pid: 1,
        urls: [config.directory],
        paths: { tmp: "C:/CoderRupee/tmp" },
        capabilities: { persistentPty: true },
      })
    if (path === "/provider")
      return json(route, typeof config.provider === "function" ? config.provider() : config.provider)
    if (path === "/provider/auth") return json(route, config.integrationMethods ?? {})
    const legacyAuth = path.match(/^\/auth\/([^/]+)$/)?.[1]
    if (legacyAuth && route.request().method() === "PUT") {
      config.onConnectKey?.({ integrationID: legacyAuth, body: route.request().postDataJSON() })
      return json(route, true)
    }
    if (path === "/instance/dispose" && route.request().method() === "POST") {
      config.onInstanceDispose?.()
      return json(route, true)
    }
    if (path === "/permission")
      return json(route, typeof config.permissions === "function" ? config.permissions() : (config.permissions ?? []))
    if (path === "/question")
      return json(route, typeof config.questions === "function" ? config.questions() : (config.questions ?? []))
    if (path === "/session/status")
      return json(
        route,
        typeof config.sessionStatus === "function" ? config.sessionStatus() : (config.sessionStatus ?? {}),
      )
    if (path === "/vcs/diff" && config.vcsDiff) return json(route, config.vcsDiff)
    if (path === "/file" && config.fileList)
      return json(route, await config.fileList(url.searchParams.get("path") ?? ""))
    if (path === "/file/content" && config.fileContent)
      return json(route, await config.fileContent(url.searchParams.get("path") ?? ""))
    if (path === "/find/file" && config.findFiles)
      return json(
        route,
        await config.findFiles({
          query: url.searchParams.get("query") ?? "",
          dirs: url.searchParams.get("dirs") ?? undefined,
          limit: url.searchParams.has("limit") ? Number(url.searchParams.get("limit")) : undefined,
        }),
      )
    if (path === "/api/reference")
      return json(route, {
        location: {
          directory: config.directory,
          project: { id: (config.project as { id?: string }).id, directory: config.directory },
        },
        data: [],
      })
    if (path === "/api/agent")
      return json(route, {
        location: location(config),
        data: [
          {
            id: "build",
            name: "Build",
            mode: "primary",
            hidden: false,
            request: { settings: {}, headers: {}, body: {} },
            permissions: [],
          },
        ],
      })
    if (path === "/api/command") return json(route, { location: location(config), data: [] })
    if (path === "/api/mcp") return json(route, { location: location(config), data: [] })
    if (path === "/api/config") return json(route, [])
    if (path === "/api/mcp/resource")
      return json(route, { location: location(config), data: { resources: [], templates: [] } })
    if (path === "/api/location")
      return json(route, {
        directory: config.directory,
        project: {
          id: (config.project as { id?: string }).id,
          directory: config.directory,
          canonical:
            (config.project as { canonical?: string }).canonical ??
            (config.project as { worktree?: string }).worktree ??
            config.directory,
        },
      })
    if (path === "/api/provider") return json(route, { location: location(config), data: v2Providers(config) })
    if (path === "/api/model") return json(route, { location: location(config), data: v2Models(config) })
    if (path === "/api/model/default")
      return json(route, { location: location(config), data: v2DefaultModel(config) })
    if (path === "/api/integration")
      return json(route, { location: location(config), data: v2Integrations(config) })
    if (path === "/api/worktree") return json(route, v2Worktrees(config))
    if (path === "/api/worktree/refresh" && route.request().method() === "POST")
      return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*" } })
    const integration = path.match(/^\/api\/integration\/([^/]+)$/)?.[1]
    if (integration && route.request().method() === "GET")
      return json(route, {
        location: location(config),
        data: { id: integration, name: integration, methods: [{ type: "key", label: "API key" }], connections: [] },
      })
    const integrationConnect = path.match(/^\/api\/integration\/([^/]+)\/connect\/key$/)?.[1]
    if (integrationConnect && route.request().method() === "POST") {
      config.onConnectKey?.({ integrationID: integrationConnect, body: route.request().postDataJSON() })
      return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*" } })
    }
    if (path === "/api/project") return json(route, [config.project])
    if (path === "/api/project/current")
      return json(route, { id: (config.project as { id?: string }).id, directory: config.directory })
    if (path.startsWith("/api/project/") && route.request().method() === "PATCH") return json(route, config.project)
    if (path === "/api/path")
      return json(route, {
        state: config.directory,
        config: config.directory,
        worktree: config.directory,
        directory: config.directory,
        home: "C:/CoderRupee",
      })
    if (path === "/api/permission/request")
      return json(route, {
        location: location(config),
        data: (typeof config.permissions === "function" ? config.permissions() : (config.permissions ?? [])).map(
          currentPermission,
        ),
      })
    if (path === "/api/question/request")
      return json(route, {
        location: location(config),
        data: typeof config.questions === "function" ? config.questions() : (config.questions ?? []),
      })
    if (path === "/api/vcs")
      return json(route, {
        location: location(config),
        data: { provider: "git", branch: { current: "main", default: "main" } },
      })
    if (path === "/api/vcs/status") return json(route, { location: location(config), data: [] })
    if (path === "/api/vcs/diff") return json(route, { location: location(config), data: config.vcsDiff ?? [] })
    if (/^\/api\/session\/[^/]+\/diff$/.test(path))
      return json(route, { location: location(config), data: config.vcsDiff ?? [] })
    // The v2 file endpoints carry the same fixtures as the v1 ones, as `{ path, type }` entries.
    if (path === "/api/fs/list")
      return json(route, {
        location: location(config),
        data: entries(await config.fileList?.(url.searchParams.get("path") ?? "")),
      })
    if (path === "/api/fs/find")
      return json(route, {
        location: location(config),
        data: entries(
          await config.findFiles?.({
            query: url.searchParams.get("query") ?? "",
            dirs: url.searchParams.get("dirs") ?? undefined,
            limit: Number(url.searchParams.get("limit") ?? 50),
          }),
        ),
      })
    const fileRead = path.match(/^\/api\/fs\/read\/(.+)$/)
    if (fileRead) {
      const content = await config.fileContent?.(decodeURIComponent(fileRead[1]!))
      const text = typeof content === "object" && content && "content" in content ? String(content.content) : ""

      return route.fulfill({
        status: 200,
        contentType: "text/plain; charset=utf-8",
        headers: { "access-control-allow-origin": "*" },
        body: text,
      })
    }
    if (path === "/api/pty/shells") return json(route, { location: location(config), data: [] })
    if (/^\/api\/pty\/[^/]+\/connect-token$/.test(path))
      return json(route, { location: location(config), data: { ticket: "e2e-ticket", expires_in: 60 } })
    if (emptyObject.has(path)) return json(route, {})
    if (emptyList.has(path)) return json(route, [])
    if (path === "/api/session") {
      const directory = url.searchParams.get("directory")
      const parentID = url.searchParams.get("parentID")
      const limit = Number(url.searchParams.get("limit") ?? 50)
      const offset = Number(url.searchParams.get("cursor") ?? 0)
      const sessions = config.sessions
        .filter((session) => !directory || session.directory === directory)
        .filter((session) => parentID !== "null" || session.parentID === undefined)
        .filter((session) => {
          const search = url.searchParams.get("search")?.toLowerCase()
          return (
            !search ||
            String(session.title ?? "")
              .toLowerCase()
              .includes(search)
          )
        })
      const ordered = url.searchParams.get("order") === "asc" ? sessions.toReversed() : sessions
      const data = ordered.slice(offset, offset + limit)
      const next = offset + limit < ordered.length ? String(offset + limit) : undefined
      return json(route, {
        data: data.map((session) => currentSession(session, config.directory, v2DefaultModel(config))),
        cursor: { next },
      })
    }
    if (path === "/api/session/active") {
      const statuses = (config.sessionStatus ?? {}) as Record<string, { type?: string }>
      return json(route, {
        data: Object.fromEntries(
          Object.entries(statuses).flatMap(([id, status]) =>
            status.type === "idle" ? [] : [[id, { type: "running" }]],
          ),
        ),
      })
    }
    if (/^\/api\/session\/[^/]+\/shell$/.test(path) && route.request().method() === "POST") {
      return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*" } })
    }
    if (/^\/api\/session\/[^/]+\/(model|agent)$/.test(path) && route.request().method() === "POST") {
      return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*" } })
    }
    const sessionPrompt = path.match(/^\/api\/session\/([^/]+)\/prompt$/)
    if (sessionPrompt && route.request().method() === "POST") {
      const body = (route.request().postDataJSON() ?? {}) as { id?: string; text?: string; delivery?: "steer" | "queue" }
      return json(route, {
        data: {
          id: body.id ?? `msg_${Date.now()}`,
          sessionID: sessionPrompt[1],
          time: { created: Date.now() },
          type: "user",
          payload: { text: body.text ?? "" },
          delivery: body.delivery ?? "steer",
        },
      })
    }
    if (/^\/api\/experimental\/session\/[^/]+\/terminal$/.test(path)) return json(route, { data: [] })
    if (path === "/api/shell") return json(route, { location: location(config), data: [] })
    if (/^\/api\/session\/[^/]+\/inbox$/.test(path)) return json(route, { data: [] })
    if (/^\/api\/session\/[^/]+\/question\/[^/]+\/(reply|reject)$/.test(path) && route.request().method() === "POST") {
      return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*" } })
    }
    if (/^\/api\/session\/[^/]+\/permission\/[^/]+\/reply$/.test(path) && route.request().method() === "POST") {
      return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*" } })
    }
    if (/^\/question\/[^/]+\/(reply|reject)$/.test(path) && route.request().method() === "POST") {
      return json(route, true)
    }
    if (/^\/session\/[^/]+\/permissions\/[^/]+$/.test(path) && route.request().method() === "POST") {
      return json(route, true)
    }
    if (
      /^\/api\/session\/[^/]+\/(archive|rename|interrupt|revert\/clear|revert\/commit)$/.test(path) &&
      route.request().method() === "POST"
    ) {
      return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*" } })
    }
    if (/^\/api\/session\/[^/]+$/.test(path) && route.request().method() === "DELETE") {
      return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*" } })
    }
    if (path in staticRoutes) return json(route, staticRoutes[path])

    const currentSessionMatch = path.match(/^\/api\/session\/([^/]+)$/)
    if (currentSessionMatch) {
      const session = config.sessions.find((item) => item.id === currentSessionMatch[1])
      if (!session) return json(route, { error: "Session not found" }, undefined, 404)
      return json(route, {
        data: currentSession(session, config.directory, v2DefaultModel(config)),
      })
    }

    const sessionMatch = path.match(/^\/session\/([^/]+)$/)
    if (sessionMatch) {
      const session = config.sessions.find((s) => s.id === sessionMatch[1])
      return json(route, session ?? {})
    }

    const projectMatch = path.match(/^\/project\/([^/]+)$/)
    if (projectMatch) return json(route, config.project)

    const messageMatch = path.match(/^\/session\/([^/]+)\/message\/([^/]+)$/)
    if (messageMatch) {
      config.onMessage?.({ sessionID: messageMatch[1]!, messageID: messageMatch[2]! })
      if (config.messageDelay !== undefined) await new Promise((resolve) => setTimeout(resolve, config.messageDelay))
      const message = config.message?.(messageMatch[1]!, messageMatch[2]!)
      if (message === undefined) return json(route, { error: "Message not found" }, undefined, 404)
      return json(route, message)
    }

    const todoMatch = path.match(/^\/session\/([^/]+)\/todo$/)
    if (todoMatch) return json(route, config.todos?.(todoMatch[1]!) ?? [])
    if (/^\/session\/[^/]+\/(children|diff)$/.test(path)) return json(route, [])

    const currentMessagesMatch = path.match(/^\/api\/session\/([^/]+)\/message$/)
    if (currentMessagesMatch) {
      const token = url.searchParams.get("cursor") ?? undefined
      const before = token ? cursors.get(token) : undefined
      if (token && !before) return json(route, { error: "Invalid cursor" }, undefined, 400)
      config.onMessages?.({ sessionID: currentMessagesMatch[1], before, phase: "start" })
      await config.beforeMessagesResponse?.({ sessionID: currentMessagesMatch[1]!, before })
      if (config.messageDelay !== undefined) await new Promise((resolve) => setTimeout(resolve, config.messageDelay))
      const pageData = config.pageMessages(currentMessagesMatch[1], Number(url.searchParams.get("limit") ?? 50), before)
      config.onMessages?.({ sessionID: currentMessagesMatch[1], before, phase: "end" })
      const cursor = pageData.cursor ? `cursor_${++nextCursor}` : undefined
      if (cursor) cursors.set(cursor, pageData.cursor!)
      return json(route, {
        data: pageData.items.map(currentMessage).reverse(),
        cursor: { next: cursor },
      })
    }

    const messagesMatch = path.match(/^\/session\/([^/]+)\/message$/)
    if (messagesMatch) {
      const token = url.searchParams.get("before") ?? undefined
      const before = token ? cursors.get(token) : undefined
      if (token && !before) return json(route, { error: "Invalid cursor" }, undefined, 400)
      config.onMessages?.({ sessionID: messagesMatch[1], before, phase: "start" })
      await config.beforeMessagesResponse?.({ sessionID: messagesMatch[1]!, before })
      if (config.messageDelay !== undefined) await new Promise((resolve) => setTimeout(resolve, config.messageDelay))
      const limit = Number(url.searchParams.get("limit") ?? 80)
      const pageData = config.pageMessages(messagesMatch[1], limit, before)
      config.onMessages?.({ sessionID: messagesMatch[1], before, phase: "end" })
      if (!pageData.cursor) return json(route, pageData.items)
      const cursor = `cursor_${++nextCursor}`
      cursors.set(cursor, pageData.cursor)
      return json(route, pageData.items, { "x-next-cursor": cursor })
    }

    if (url.port === targetPort && targetPort !== appPort) return json(route, {})
    return route.fallback()
  })
}

// The v2 file endpoints list `{ path, type }` entries; the fixtures name files as strings or v1 entries.
function entries(value: unknown) {
  if (!Array.isArray(value)) return []

  return value.flatMap((item) => {
    if (typeof item === "string") return [{ path: item, type: "file" }]
    if (!item || typeof item !== "object" || !("path" in item)) return []

    return [{ path: String(item.path), type: item.type === "directory" ? "directory" : "file" }]
  })
}

function location(config: MockServerConfig) {
  return {
    directory: config.directory,
    project: { id: (config.project as { id?: string }).id, directory: config.directory },
  }
}

// The v1 provider fixture carries the catalog in `{ all, connected, default }`; the v2 endpoints expose
// the connected providers and their models as flat lists.
function providerFixture(config: MockServerConfig) {
  const value = typeof config.provider === "function" ? config.provider() : config.provider
  const input = (value && typeof value === "object" ? value : {}) as {
    all?: unknown
    connected?: unknown
    default?: { providerID?: string; modelID?: string }
  }
  const all = Array.isArray(input.all)
    ? input.all.filter(
        (item): item is Record<string, unknown> =>
          !!item && typeof item === "object" && typeof (item as { id?: unknown }).id === "string",
      )
    : []
  const connected = Array.isArray(input.connected)
    ? new Set(input.connected.map(String))
    : new Set(all.map((item) => String(item.id)))
  return { all, connected, default: input.default }
}

function v2Providers(config: MockServerConfig) {
  const fixture = providerFixture(config)
  return fixture.all
    .filter((provider) => fixture.connected.has(String(provider.id)))
    .map((provider) => ({
      id: String(provider.id),
      name: typeof provider.name === "string" ? provider.name : String(provider.id),
      activation: "enabled",
      package:
        typeof provider.package === "string"
          ? provider.package
          : typeof provider.npm === "string"
            ? provider.npm
            : String(provider.id),
    }))
}

function v2Models(config: MockServerConfig) {
  const fixture = providerFixture(config)
  return fixture.all
    .filter((provider) => fixture.connected.has(String(provider.id)))
    .flatMap((provider) => {
      const providerID = String(provider.id)
      const models = provider.models
      const entries = Array.isArray(models)
        ? models.flatMap((item) =>
            item && typeof item === "object" && typeof (item as { id?: unknown }).id === "string"
              ? [[String((item as { id: string }).id), item] as const]
              : [],
          )
        : models && typeof models === "object"
          ? Object.entries(models as Record<string, unknown>)
          : []
      return entries.flatMap(([key, value]) => {
        if (!value || typeof value !== "object") return []
        const model = value as Record<string, unknown>
        const id = String(model.id ?? key)
        const limit = model.limit && typeof model.limit === "object" ? (model.limit as Record<string, unknown>) : {}
        const time = model.time && typeof model.time === "object" ? (model.time as Record<string, unknown>) : {}
        return [
          {
            id,
            modelID: id,
            providerID,
            ...(typeof model.family === "string" ? { family: model.family } : {}),
            name: typeof model.name === "string" ? model.name : id,
            capabilities: { tools: true, input: ["text"], output: ["text"] },
            variants: v2Variants(model.variants),
            time: { released: typeof time.released === "number" ? time.released : 0 },
            cost: v2Cost(model.cost),
            status: typeof model.status === "string" ? model.status : "active",
            enabled: typeof model.enabled === "boolean" ? model.enabled : true,
            limit: {
              context: typeof limit.context === "number" ? limit.context : 200_000,
              ...(typeof limit.input === "number" ? { input: limit.input } : {}),
              output: typeof limit.output === "number" ? limit.output : 8_000,
            },
          },
        ]
      })
    })
}

function v2Variants(value: unknown) {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => {
      if (typeof item === "string") return [{ id: item, settings: {} }]
      if (!item || typeof item !== "object") return []
      const variant = item as Record<string, unknown>
      return [
        {
          id: String(variant.id ?? variant.name ?? index),
          settings: variant.settings && typeof variant.settings === "object" ? variant.settings : {},
          ...(variant.headers && typeof variant.headers === "object" ? { headers: variant.headers } : {}),
          ...(variant.body && typeof variant.body === "object" ? { body: variant.body } : {}),
        },
      ]
    })
  }
  if (!value || typeof value !== "object") return []
  return Object.entries(value as Record<string, unknown>).map(([id, settings]) => ({
    id,
    settings: settings && typeof settings === "object" ? settings : {},
  }))
}

function v2Cost(value: unknown) {
  const items = Array.isArray(value) ? value : value && typeof value === "object" ? [value] : []
  return items.flatMap((item) => {
    if (!item || typeof item !== "object") return []
    const cost = item as { tier?: unknown; input?: unknown; output?: unknown; cache?: { read?: unknown; write?: unknown } }
    return [
      {
        ...(cost.tier && typeof cost.tier === "object" ? { tier: cost.tier } : {}),
        input: Number(cost.input ?? 0),
        output: Number(cost.output ?? 0),
        cache: { read: Number(cost.cache?.read ?? 0), write: Number(cost.cache?.write ?? 0) },
      },
    ]
  })
}

function v2DefaultModel(config: MockServerConfig) {
  const fixture = providerFixture(config)
  const models = v2Models(config)
  const preferred =
    fixture.default?.providerID && fixture.default.modelID
      ? models.find(
          (model) => model.providerID === fixture.default!.providerID && model.id === fixture.default!.modelID,
        )
      : undefined
  return preferred ?? models[0] ?? null
}

function v2Integrations(config: MockServerConfig) {
  const fixture = providerFixture(config)
  const entries = new Map<string, string>()
  for (const provider of fixture.all) {
    const id = String(provider.id)
    entries.set(id, typeof provider.name === "string" ? provider.name : id)
  }
  for (const id of Object.keys(config.integrationMethods ?? {})) {
    if (!entries.has(id)) entries.set(id, id)
  }
  return Array.from(entries, ([id, name]) => ({
    id,
    name,
    methods: [{ type: "key", label: "API key" }],
    connections: [],
  }))
}

function v2Worktrees(config: MockServerConfig) {
  const project = config.project as { canonical?: string; worktree?: string; sandboxes?: unknown }
  const directory = project.canonical ?? project.worktree ?? config.directory
  const sandboxes = Array.isArray(project.sandboxes)
    ? project.sandboxes.flatMap((item) => {
        if (typeof item === "string") return [{ directory: item }]
        if (item && typeof item === "object" && typeof (item as { directory?: unknown }).directory === "string")
          return [item]
        return []
      })
    : []
  return [{ directory }, ...sandboxes]
}

function currentPermission(value: unknown) {
  const permission = value as Record<string, unknown>
  if (permission.action) return permission
  const tool = permission.tool as { messageID?: string; callID?: string } | undefined
  return {
    id: permission.id,
    sessionID: permission.sessionID,
    action: permission.permission,
    resources: permission.patterns ?? [],
    save: permission.always,
    metadata: permission.metadata,
    source:
      tool?.messageID && tool.callID ? { type: "tool", messageID: tool.messageID, callID: tool.callID } : undefined,
  }
}

export function currentSession(
  session: { id: string } & Record<string, unknown>,
  fallbackDirectory?: string,
  fallbackModel?: { id: string; providerID: string },
) {
  const time = session.time && typeof session.time === "object" ? session.time : {}
  return {
    id: session.id,
    parentID: session.parentID,
    projectID: session.projectID ?? "project",
    agent: session.agent ?? "build",
    model: session.model ?? fallbackModel ?? { id: "mock-model", providerID: "mock-provider" },
    cost: session.cost ?? 0,
    tokens: session.tokens ?? { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
    time: {
      created: "created" in time && typeof time.created === "number" ? time.created : 0,
      updated: "updated" in time && typeof time.updated === "number" ? time.updated : 0,
      ...(session.time && typeof session.time === "object" && "archived" in session.time
        ? { archived: session.time.archived }
        : {}),
    },
    title: session.title ?? session.id,
    location: {
      directory: typeof session.directory === "string" ? session.directory : fallbackDirectory,
      ...(typeof session.workspaceID === "string" ? { workspaceID: session.workspaceID } : {}),
    },
    subpath: session.path,
    revert: session.revert,
  }
}

function currentMessage(value: unknown) {
  const item = value as {
    info: Record<string, unknown> & { id: string; role: "user" | "assistant"; time: { created: number } }
    parts: Array<Record<string, unknown> & { type: string }>
  }
  if (item.info.role === "user") {
    return {
      id: item.info.id,
      type: "user",
      time: item.info.time,
      text: item.parts
        .flatMap((part) => (part.type === "text" && typeof part.text === "string" ? [part.text] : []))
        .join("\n"),
    }
  }
  return {
    id: item.info.id,
    type: "assistant",
    time: item.info.time,
    agent: item.info.agent ?? "build",
    model: { id: item.info.modelID ?? "model", providerID: item.info.providerID ?? "provider" },
    cost: item.info.cost,
    tokens: item.info.tokens,
    error: item.info.error,
    content: item.parts.flatMap<unknown>((part) => {
      if (part.type === "text" || part.type === "reasoning") return [{ type: part.type, text: part.text ?? "" }]
      if (part.type !== "tool") return []
      const state = part.state as Record<string, unknown>
      return [
        {
          type: "tool",
          id: part.id,
          name: part.tool,
          time: state.time ?? { created: item.info.time.created },
          state:
            state.status === "pending"
              ? { status: "streaming", input: state.raw ?? JSON.stringify(state.input ?? {}) }
              : state.status === "completed"
                ? {
                    status: "completed",
                    input: state.input ?? {},
                    metadata: state.metadata ?? {},
                    content: [{ type: "text", text: state.output ?? "" }],
                  }
                : state.status === "error"
                  ? {
                      status: "error",
                      input: state.input ?? {},
                      metadata: state.metadata ?? {},
                      content: [],
                      error: { type: "ToolError", message: state.error ?? "Tool failed" },
                    }
                  : { status: "running", input: state.input ?? {}, metadata: state.metadata ?? {}, content: [] },
        },
      ]
    }),
  }
}

function json(route: Route, body: unknown, headers?: Record<string, string>, status = 200) {
  return route.fulfill({
    status,
    contentType: "application/json",
    headers: {
      "access-control-allow-origin": "*",
      "access-control-expose-headers": "x-next-cursor",
      ...headers,
    },
    body: JSON.stringify(body ?? null),
  })
}

function sse(route: Route, events?: unknown[], retry?: number) {
  return route.fulfill({
    status: 200,
    contentType: "text/event-stream",
    body: `${retry === undefined ? "" : `retry: ${retry}\n\n`}${events?.map((event) => `data: ${JSON.stringify(event)}\n\n`).join("") || ": ok\n\n"}`,
  })
}

function currentEvent(input: unknown) {
  if (!input || typeof input !== "object" || !("payload" in input)) return input
  const envelope = input as { directory?: string; payload?: unknown }
  if (!envelope.payload || typeof envelope.payload !== "object") return input
  const payload = envelope.payload as { id?: string; type?: string; properties?: unknown }
  if (!payload.type) return input
  return {
    id: payload.id ?? `evt_mock_${Date.now()}`,
    created: Date.now(),
    type: payload.type,
    data: payload.properties ?? {},
    location: envelope.directory && envelope.directory !== "global" ? { directory: envelope.directory } : undefined,
  }
}
