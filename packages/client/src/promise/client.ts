export * as OpenCode from "./client.js"

import { CoderRupee } from "../generated/index.js"
import { SharedEvents } from "../shared-events.js"
import { makeRpc } from "./rpc.js"
import { createRequester, encodePath } from "./request.js"
import type { ClientOptions, LegacyClient } from "./legacy-client.js"

export type { ClientOptions, RequestOptions } from "./legacy-client.js"

type Raw = ReturnType<typeof CoderRupee.make>

export function make(options: ClientOptions) {
  const rawFetch: typeof globalThis.fetch = options.fetch ?? globalThis.fetch
  const prefix = basePathPrefix(options.baseUrl)
  const fetch = (prefix
    ? (input: Parameters<typeof rawFetch>[0], init?: Parameters<typeof rawFetch>[1]) => {
        const url =
          input instanceof URL
            ? new URL(input.href)
            : typeof input === "string"
              ? new URL(input)
              : new URL(input instanceof Request ? input.url : String(input))
        url.pathname = prefix + url.pathname
        return rawFetch(url, init)
      }
    : rawFetch) as typeof globalThis.fetch
  const raw = CoderRupee.make({ baseUrl: options.baseUrl, fetch, headers: options.headers })
  const compat = createRequester({ baseUrl: options.baseUrl, fetch: rawFetch, headers: options.headers })
  const legacy = createLegacyClient(raw, compat) as unknown as LegacyClient
  const events = SharedEvents.make((signal, onActivity) =>
    legacy.event.subscribe(undefined, { signal, onActivity }),
  )
  return {
    ...legacy,
    rpc: Object.assign(makeRpc({ rpc: legacy.rpc }, events), legacy.rpc),
    event: events,
    integrations: raw.integrations,
  }
}

function basePathPrefix(baseUrl: string) {
  if (!URL.canParse(baseUrl)) return ""
  return new URL(baseUrl).pathname.replace(/\/+$/, "")
}

type Requester = ReturnType<typeof createRequester>

function createLegacyClient(raw: Raw, compat: Requester): Omit<LegacyClient, "event" | "rpc"> & { rpc: LegacyClient["rpc"]; event: LegacyClient["event"] } {
  const request = compat.request
  const sse = compat.sse

  const session: LegacyClient["session"] = {
    list: (input, requestOptions) => raw.sessions.list(input as never, requestOptions) as never,
    create: (input, requestOptions) => raw.sessions.create(input as never, requestOptions) as never,
    active: (requestOptions) => raw.sessions.active(requestOptions) as never,
    get: (input, requestOptions) => raw.sessions.get(input as never, requestOptions) as never,
    remove: (input, requestOptions) => raw.sessions.remove(input as never, requestOptions),
    fork: (input, requestOptions) => raw.sessions.fork(input as never, requestOptions) as never,
    switchAgent: (input, requestOptions) => raw.sessions.switchAgent(input as never, requestOptions),
    switchModel: (input, requestOptions) => raw.sessions.switchModel(input as never, requestOptions),
    update: (input, requestOptions) => raw.sessions.update(input as never, requestOptions),
    move: (input, requestOptions) => raw.sessions.move(input as never, requestOptions),
    prompt: (input, requestOptions) =>
      raw.sessions.prompt(normalizePromptInput(input) as never, requestOptions) as never,
    command: (input, requestOptions) =>
      raw.sessions.command(normalizePromptInput(input) as never, requestOptions),
    synthetic: (input, requestOptions) => raw.sessions.synthetic(input as never, requestOptions) as never,
    shell: (input, requestOptions) => raw.sessions.shell(input as never, requestOptions),
    compact: (input, requestOptions) => raw.sessions.compact(input as never, requestOptions) as never,
    revert: {
      stage: (input, requestOptions) => raw.sessions.stage(input as never, requestOptions) as never,
      clear: (input, requestOptions) => raw.sessions.delete(input as never, requestOptions),
      commit: (input, requestOptions) => raw.sessions.commit(input as never, requestOptions),
    },
    context: (input, requestOptions) => raw.sessions.context(input as never, requestOptions) as never,
    diff: (input, requestOptions) => raw.sessions.diff(input as never, requestOptions) as never,
    inbox: {
      list: (input, requestOptions) => raw.sessions["inbox.list"](input as never, requestOptions) as never,
      cancel: (input, requestOptions) => raw.sessions["inbox.cancel"](input as never, requestOptions),
      update: (input, requestOptions) => raw.sessions["inbox.update"](input as never, requestOptions),
    },
    generate: (input, requestOptions) => raw.sessions.generate(input as never, requestOptions) as never,
    interrupt: (input, requestOptions) => raw.sessions.interrupt(input as never, requestOptions) as never,
    background: (input, requestOptions) => raw.sessions.background(input as never, requestOptions),
    message: {
      get: (input, requestOptions) => raw.sessions.message(input as never, requestOptions) as never,
    },
    form: {
      list: (input, requestOptions) => raw.sessions["form.list"](input as never, requestOptions) as never,
      create: (input, requestOptions) => raw.sessions["form.create"](input as never, requestOptions) as never,
      get: (input, requestOptions) => raw.sessions["form.get"](input as never, requestOptions) as never,
      reply: (input, requestOptions) => raw.sessions["form.reply"](input as never, requestOptions),
      cancel: (input, requestOptions) => raw.sessions["form.cancel"](input as never, requestOptions),
    },
    environment: (input, requestOptions) => raw.sessions.environment(input as never, requestOptions),
    view: (input, requestOptions) => raw.sessions.view(input as never, requestOptions),
    stats: (input, requestOptions) => raw.experimental.stats(input as never, requestOptions) as never,
    import: (input, requestOptions) => raw.experimental.import(input as never, requestOptions) as never,
    export: (input, requestOptions) => raw.experimental.export(input as never, requestOptions) as never,
    skill: (input, requestOptions) => raw.experimental.sessionSkill(input as never, requestOptions),
    wait: (input, requestOptions) => raw.experimental.wait(input as never, requestOptions),
    instructions: {
      entry: {
        list: (input, requestOptions) =>
          raw.experimental.sessionInstructionsList(input as never, requestOptions) as never,
        put: (input, requestOptions) => raw.experimental.sessionInstructionsSet(input as never, requestOptions) as never,
        remove: (input, requestOptions) =>
          raw.experimental.sessionInstructionsRemove(input as never, requestOptions),
      },
    },
    log: (input, requestOptions) => raw.experimental.sessionLog(input as never, requestOptions) as never,
  }

  const experimental: LegacyClient["experimental"] = {
    session: {
      stats: (input, requestOptions) => raw.experimental.stats(input as never, requestOptions) as never,
      import: (input, requestOptions) => raw.experimental.import(input as never, requestOptions) as never,
      export: (input, requestOptions) => raw.experimental.export(input as never, requestOptions) as never,
      skill: (input, requestOptions) => raw.experimental.sessionSkill(input as never, requestOptions),
      wait: (input, requestOptions) => raw.experimental.wait(input as never, requestOptions),
      instructions: {
        entry: {
          list: (input, requestOptions) =>
            raw.experimental.sessionInstructionsList(input as never, requestOptions) as never,
          put: (input, requestOptions) =>
            raw.experimental.sessionInstructionsSet(input as never, requestOptions) as never,
          remove: (input, requestOptions) =>
            raw.experimental.sessionInstructionsRemove(input as never, requestOptions),
        },
      },
      log: (input, requestOptions) => raw.experimental.sessionLog(input as never, requestOptions) as never,
    },
    generate: {
      text: (input, requestOptions) => raw.generate.text(input as never, requestOptions),
      image: (input, requestOptions) => raw.generate.image(input as never, requestOptions) as never,
      decisions: (input, requestOptions) => raw.generate.decisions(input as never, requestOptions) as never,
    },
    voice: {
      models: (requestOptions) => raw["server.voice"].models(requestOptions) as never,
      session: (input, requestOptions) => raw["server.voice"].session(input as never, requestOptions) as never,
    },
    integration: {
      wellknown: {
        add: (input, requestOptions) => raw.experimental.wellknown(input as never, requestOptions),
      },
    },
    mcp: {
      add: (input, requestOptions) =>
        request(
          {
            method: "PUT",
            path: `/api/experimental/mcp/${encodeURIComponent(input.server)}`,
            query: { location: input.location },
            body: { config: input.config },
            successStatus: 204,
            declaredStatuses: [400, 401, 404],
            empty: true,
          },
          requestOptions,
        ),
      remove: (input, requestOptions) =>
        request(
          {
            method: "DELETE",
            path: `/api/experimental/mcp/${encodeURIComponent(input.server)}`,
            query: { location: input.location },
            successStatus: 204,
            declaredStatuses: [400, 401, 404],
            empty: true,
          },
          requestOptions,
        ),
      connect: (input, requestOptions) =>
        request(
          {
            method: "POST",
            path: `/api/experimental/mcp/${encodeURIComponent(input.server)}/connect`,
            query: { location: input.location },
            successStatus: 204,
            declaredStatuses: [400, 401, 404],
            empty: true,
          },
          requestOptions,
        ),
      disconnect: (input, requestOptions) =>
        request(
          {
            method: "POST",
            path: `/api/experimental/mcp/${encodeURIComponent(input.server)}/disconnect`,
            query: { location: input.location },
            successStatus: 204,
            declaredStatuses: [400, 401, 404],
            empty: true,
          },
          requestOptions,
        ),
      client: {
        token: (input, requestOptions) =>
          request(
            {
              method: "POST",
              path: `/api/experimental/client-mcp/token`,
              query: { location: input.location, name: input.name },
              headers: { "x-opencode-ticket": input["x-opencode-ticket"] },
              successStatus: 200,
              declaredStatuses: [400, 401, 403, 404],
              empty: false,
            },
            requestOptions,
          ),
      },
    },
    file: {
      write: (input, requestOptions) =>
        raw.experimental.fileWrite(
          {
            location: input.location,
            path: input.path,
            content: bytesToBase64(input.payload),
          } as never,
          requestOptions,
        ) as never,
      watch: (input, requestOptions) => raw.files.watch(input as never, requestOptions) as never,
      unwatch: (input, requestOptions) => raw.files.unwatch(input as never, requestOptions) as never,
    },
    persistentPty: {
      read: (input, requestOptions) =>
        raw["server.persistentPty.session"].read(input as never, requestOptions) as never,
      list: (input, requestOptions) =>
        raw["server.persistentPty.session"].list(input as never, requestOptions) as never,
      create: (input, requestOptions) =>
        raw["server.persistentPty.session"].create(input as never, requestOptions) as never,
      shutdown: (requestOptions) => raw["server.persistentPty"].shutdown(requestOptions),
      handoff: (requestOptions) => raw["server.persistentPty"].handoff(requestOptions) as never,
      get: (input, requestOptions) => raw["server.persistentPty"].get(input as never, requestOptions) as never,
      update: (input, requestOptions) =>
        raw["server.persistentPty"].update(input as never, requestOptions) as never,
      snapshot: (input, requestOptions) =>
        raw["server.persistentPty"].snapshot(input as never, requestOptions) as never,
      remove: (input, requestOptions) => raw["server.persistentPty"].remove(input as never, requestOptions),
      connectToken: (input, requestOptions) =>
        raw["server.persistentPty"].connectToken(input as never, requestOptions) as never,
    },
    media: {
      get: (input, requestOptions) =>
        request(
          {
            method: "GET",
            path: `/api/experimental/media/${encodeURIComponent(input.hash)}`,
            successStatus: 200,
            declaredStatuses: [400, 401, 404],
            empty: false,
            binary: true,
          },
          requestOptions,
        ),
    },
    schedule: {
      create: (input, requestOptions) =>
        request(
          {
            method: "POST",
            path: `/api/experimental/schedule`,
            body: {
              sessionID: input.sessionID,
              name: input.name,
              when: input.when,
              if: input.if,
              until: input.until,
              ends: input.ends,
              prompt: input.prompt,
            },
            successStatus: 200,
            declaredStatuses: [400, 401, 403, 404],
            empty: false,
          },
          requestOptions,
        ).then((value) => (value as { data: never }).data),
      list: (input, requestOptions) =>
        request(
          {
            method: "GET",
            path: `/api/experimental/schedule`,
            query: { sessionID: input.sessionID },
            successStatus: 200,
            declaredStatuses: [400, 401, 403, 404],
            empty: false,
          },
          requestOptions,
        ).then((value) => (value as { data: never }).data),
      get: (input, requestOptions) =>
        request(
          {
            method: "GET",
            path: `/api/experimental/schedule/${encodeURIComponent(input.scheduleID)}`,
            successStatus: 200,
            declaredStatuses: [400, 401, 403, 404],
            empty: false,
          },
          requestOptions,
        ).then((value) => (value as { data: never }).data),
      pause: (input, requestOptions) =>
        request(
          {
            method: "POST",
            path: `/api/experimental/schedule/${encodeURIComponent(input.scheduleID)}/pause`,
            successStatus: 200,
            declaredStatuses: [400, 401, 403, 404],
            empty: false,
          },
          requestOptions,
        ).then((value) => (value as { data: never }).data),
      resume: (input, requestOptions) =>
        request(
          {
            method: "POST",
            path: `/api/experimental/schedule/${encodeURIComponent(input.scheduleID)}/resume`,
            successStatus: 200,
            declaredStatuses: [400, 401, 403, 404],
            empty: false,
          },
          requestOptions,
        ).then((value) => (value as { data: never }).data),
      delete: (input, requestOptions) =>
        request(
          {
            method: "DELETE",
            path: `/api/experimental/schedule/${encodeURIComponent(input.scheduleID)}`,
            successStatus: 204,
            declaredStatuses: [400, 401, 403, 404],
            empty: true,
          },
          requestOptions,
        ),
    },
    artifacts: {
      providers: (input, requestOptions) => raw.experimental.providers(input as never, requestOptions) as never,
      list: (input, requestOptions) => raw.experimental.list(input as never, requestOptions) as never,
      create: (input, requestOptions) => raw.experimental.create(input as never, requestOptions) as never,
      get: (input, requestOptions) => raw.experimental.get(input as never, requestOptions) as never,
      update: (input, requestOptions) => raw.experimental.update(input as never, requestOptions) as never,
      delete: (input, requestOptions) => raw.experimental.delete(input as never, requestOptions),
      view: (input, requestOptions) =>
        request(
          {
            method: "GET",
            path: `/api/experimental/artifacts/${encodeURIComponent(input.artifactID)}/view/${encodePath(input.path)}`,
            query: { location: input.location },
            successStatus: 200,
            declaredStatuses: [400, 401, 403, 404, 503],
            empty: false,
            binary: true,
          },
          requestOptions,
        ),
    },
    job: {
      list: (input, requestOptions) => raw.jobs.list(input as never, requestOptions) as never,
    },
    migration: {
      v1: {
        status: (requestOptions) => raw.experimental.migrationStatus(requestOptions) as never,
      },
    },
    usage: {
      limits: (input, requestOptions) => raw["server.usage"].limits(input as never, requestOptions) as never,
    },
    config: {
      update: (input, requestOptions) =>
        raw.config.update(
          { ...input, shell: typeof input.shell === "string" ? input.shell : undefined } as never,
          requestOptions,
        ),
    },
  }

  const integration: LegacyClient["integration"] = {
    list: (input, requestOptions) => raw.integrations.list(input as never, requestOptions) as never,
    get: (input, requestOptions) => raw.integrations.get(input as never, requestOptions) as never,
    connect: {
      key: (input, requestOptions) => raw.integrations.connectKey(input as never, requestOptions),
      // The current protocol has no external connect method; keep the legacy call as a no-op.
      external: () => Promise.resolve(),
    },
    oauth: {
      connect: (input, requestOptions) =>
        raw.integrations.connectOauth(
          {
            integrationID: input.integrationID,
            location: input.location,
            methodID: input.methodID,
            inputs: input.inputs ?? {},
            label: input.label,
          } as never,
          requestOptions,
        ) as never,
      status: (input, requestOptions) =>
        raw.integrations.attemptStatus({ attemptID: input.attemptID, location: input.location }, requestOptions) as never,
      complete: (input, requestOptions) =>
        raw.integrations.attemptComplete(
          { attemptID: input.attemptID, location: input.location, code: input.code },
          requestOptions,
        ),
      cancel: (input, requestOptions) =>
        raw.integrations.attemptCancel({ attemptID: input.attemptID, location: input.location }, requestOptions),
    },
    command: {
      connect: (input, requestOptions) => raw.integrations.connectCommand(input as never, requestOptions) as never,
      status: (input, requestOptions) => raw.integrations.commandStatus(input as never, requestOptions) as never,
      cancel: (input, requestOptions) => raw.integrations.commandCancel(input as never, requestOptions),
    },
    wellknown: {
      add: (input, requestOptions) => raw.experimental.wellknown(input as never, requestOptions),
    },
  }

  const legacy: Omit<LegacyClient, "event" | "rpc"> & { rpc: LegacyClient["rpc"]; event: LegacyClient["event"] } = {
    server: {
      info: (requestOptions) => raw.health.info(requestOptions) as never,
      pair: (requestOptions) => raw.health.pair(requestOptions) as never,
      connect: (input, requestOptions) => raw.health.connect(input, requestOptions) as never,
    },
    location: {
      get: (input, requestOptions) => raw.location.get(input as never, requestOptions) as never,
      reload: (requestOptions) => raw.location.reload(undefined, requestOptions).then(() => undefined),
    },
    agent: {
      list: (input, requestOptions) => raw.agents.list(input as never, requestOptions) as never,
      get: (input, requestOptions) => raw.agents.get(input as never, requestOptions) as never,
    },
    plugin: {
      list: (input, requestOptions) => raw.plugin.list(input as never, requestOptions) as never,
      gui: (input, requestOptions) => raw.plugin.gui(input as never, requestOptions) as never,
      check: (input, requestOptions) => raw.plugin.check(input as never, requestOptions) as never,
      update: (input, requestOptions) => raw.plugin.update(input as never, requestOptions),
    },
    experimental,
    message: {
      list: (input, requestOptions) => raw.messages.list(input as never, requestOptions) as never,
    },
    model: {
      list: (input, requestOptions) => raw.models.list(input as never, requestOptions) as never,
      default: (input, requestOptions) => raw.models.default(input as never, requestOptions) as never,
    },
    provider: {
      list: (input, requestOptions) => raw.providers.list(input as never, requestOptions) as never,
      get: (input, requestOptions) => raw.providers.get(input as never, requestOptions) as never,
    },
    integration,
    mcp: {
      list: (input, requestOptions) =>
        request(
          {
            method: "GET",
            path: `/api/mcp`,
            query: { location: input?.location },
            successStatus: 200,
            declaredStatuses: [400, 401, 404],
            empty: false,
          },
          requestOptions,
        ),
      resource: {
        catalog: (input, requestOptions) =>
          request(
            {
              method: "GET",
              path: `/api/mcp/resource`,
              query: { location: input?.location },
              successStatus: 200,
              declaredStatuses: [400, 401, 404],
              empty: false,
            },
            requestOptions,
          ),
      },
      add: (input, requestOptions) => experimental.mcp.add(input, requestOptions),
      remove: (input, requestOptions) => experimental.mcp.remove(input, requestOptions),
      connect: (input, requestOptions) => experimental.mcp.connect(input, requestOptions),
      disconnect: (input, requestOptions) => experimental.mcp.disconnect(input, requestOptions),
      client: { token: (input, requestOptions) => experimental.mcp.client.token(input, requestOptions) },
    },
    credential: {
      list: (requestOptions) => raw.credentials.list(requestOptions) as never,
      create: (input, requestOptions) => raw.credentials.create(input as never, requestOptions) as never,
      update: (input, requestOptions) => raw.credentials.update(input as never, requestOptions),
      activate: (input, requestOptions) => raw.credentials.activate(input as never, requestOptions),
      remove: (input, requestOptions) => raw.credentials.remove(input as never, requestOptions),
    },
    project: {
      list: (input, requestOptions) =>
        request(
          {
            method: "GET",
            path: `/api/project`,
            query: { archived: input?.archived },
            successStatus: 200,
            declaredStatuses: [400, 401],
            empty: false,
          },
          requestOptions,
        ),
      update: (input, requestOptions) =>
        request(
          {
            method: "PATCH",
            path: `/api/project/${encodeURIComponent(input.projectID)}`,
            body: {
              canonical: input.canonical,
              name: input.name,
              icon: input.icon,
              commands: input.commands,
            },
            successStatus: 200,
            declaredStatuses: [400, 401, 404],
            empty: false,
          },
          requestOptions,
        ),
    },
    form: {
      list: (input, requestOptions) => raw["server.form"].list(input as never, requestOptions) as never,
    },
    permission: {
      request: {
        list: (input, requestOptions) => raw.permissions.listRequests(input as never, requestOptions) as never,
      },
      saved: {
        list: (input, requestOptions) => raw.permissions.listSaved(input as never, requestOptions) as never,
        update: (input, requestOptions) => raw.permissions.update(input as never, requestOptions) as never,
        remove: (input, requestOptions) => raw.permissions.removeSaved(input as never, requestOptions),
      },
      create: (input, requestOptions) => raw.permissions.create(input as never, requestOptions) as never,
      list: (input, requestOptions) => raw.permissions.list(input as never, requestOptions) as never,
      get: (input, requestOptions) => raw.permissions.get(input as never, requestOptions) as never,
      reply: (input, requestOptions) =>
        raw.permissions.reply(
          {
            sessionID: input.sessionID,
            requestID: input.requestID,
            reply: input.decision,
            message: input.message,
          },
          requestOptions,
        ),
    },
    file: {
      read: (input, requestOptions) =>
        request(
          {
            method: "GET",
            path: `/api/fs/read/${encodePath(input.path)}`,
            query: { location: input.location },
            successStatus: 200,
            declaredStatuses: [400, 401, 404],
            empty: false,
            binary: true,
          },
          requestOptions,
        ),
      list: (input, requestOptions) => raw.files.list(input as never, requestOptions) as never,
      find: (input, requestOptions) => raw.files.find(input as never, requestOptions) as never,
      write: (input, requestOptions) => experimental.file.write(input, requestOptions),
      watch: (input, requestOptions) => raw.files.watch(input as never, requestOptions),
      unwatch: (input, requestOptions) => raw.files.unwatch(input as never, requestOptions),
    },
    command: {
      list: (input, requestOptions) => raw.commands.list(input as never, requestOptions) as never,
    },
    skill: {
      list: (input, requestOptions) => raw.skills.list(input as never, requestOptions) as never,
    },
    rpc: {
      call: (input, requestOptions) =>
        request(
          {
            method: "POST",
            path: `/api/rpc/${encodeURIComponent(input.rpcID)}/${encodeURIComponent(input.method)}`,
            query: { location: input.location },
            body: { input: input.input },
            successStatus: 200,
            declaredStatuses: [400, 401, 404, 500],
            empty: false,
          },
          requestOptions,
        ),
    },
    event: {
      subscribe: (input, requestOptions) => {
        const source = sse(
          {
            method: "GET",
            path: `/api/event`,
            successStatus: 200,
            declaredStatuses: [400, 401],
            empty: false,
          },
          requestOptions,
        ) as AsyncIterable<LegacyClient["event"] extends { subscribe: (...args: never[]) => infer R } ? (R extends AsyncIterable<infer E> ? E : never) : never>
        const types = input?.types?.length ? new Set<string>(input.types) : undefined
        if (!types) return source
        return {
          async *[Symbol.asyncIterator]() {
            for await (const event of source) {
              const type = (event as { type?: string }).type
              if (type === "server.connected" || (type !== undefined && types.has(type))) yield event
            }
          },
        }
      },
    },
    pty: {
      list: (input, requestOptions) => raw.ptys.list(input as never, requestOptions) as never,
      create: (input, requestOptions) => raw.ptys.create(input as never, requestOptions) as never,
      get: (input, requestOptions) => raw.ptys.get(input as never, requestOptions) as never,
      update: (input, requestOptions) => raw.ptys.update(input as never, requestOptions) as never,
      remove: (input, requestOptions) => raw.ptys.remove(input as never, requestOptions),
      connect: {
        token: (input, requestOptions) =>
          request(
            {
              method: "POST",
              path: `/api/pty/${encodeURIComponent(input.ptyID)}/connect-token`,
              query: { location: input.location },
              headers: { "x-opencode-ticket": input["x-opencode-ticket"] },
              successStatus: 200,
              declaredStatuses: [400, 401, 403, 404],
              empty: false,
            },
            requestOptions,
          ),
      },
    },
    shell: {
      list: (input, requestOptions) =>
        request(
          {
            method: "GET",
            path: `/api/shell`,
            query: { location: input?.location },
            successStatus: 200,
            declaredStatuses: [400, 401, 404],
            empty: false,
          },
          requestOptions,
        ),
      create: (input, requestOptions) =>
        request(
          {
            method: "POST",
            path: `/api/shell`,
            query: { location: input.location },
            body: {
              command: input.command,
              cwd: input.cwd,
              timeout: input.timeout,
              metadata: input.metadata,
            },
            successStatus: 200,
            declaredStatuses: [400, 401, 404],
            empty: false,
          },
          requestOptions,
        ),
      get: (input, requestOptions) =>
        request(
          {
            method: "GET",
            path: `/api/shell/${encodeURIComponent(input.id)}`,
            query: { location: input.location },
            successStatus: 200,
            declaredStatuses: [400, 401, 404],
            empty: false,
          },
          requestOptions,
        ),
      output: (input, requestOptions) =>
        request(
          {
            method: "GET",
            path: `/api/shell/${encodeURIComponent(input.id)}/output`,
            query: { location: input.location, cursor: input.cursor, limit: input.limit },
            successStatus: 200,
            declaredStatuses: [400, 401, 404],
            empty: false,
          },
          requestOptions,
        ),
      remove: (input, requestOptions) =>
        request(
          {
            method: "DELETE",
            path: `/api/shell/${encodeURIComponent(input.id)}`,
            query: { location: input.location },
            successStatus: 204,
            declaredStatuses: [400, 401, 404],
            empty: true,
          },
          requestOptions,
        ),
    },
    reference: {
      list: (input, requestOptions) => raw.references.list(input as never, requestOptions) as never,
    },
    worktree: {
      list: (input, requestOptions) =>
        request(
          {
            method: "GET",
            path: `/api/worktree`,
            query: { projectID: input.projectID },
            successStatus: 200,
            declaredStatuses: [400, 401, 404],
            empty: false,
          },
          requestOptions,
        ),
      create: (input, requestOptions) =>
        request(
          {
            method: "POST",
            path: `/api/worktree`,
            body: {
              projectID: input.projectID,
              from: input.from,
              branch: input.branch,
              directory: input.directory,
              name: input.name,
            },
            successStatus: 200,
            declaredStatuses: [400, 401, 404],
            empty: false,
          },
          requestOptions,
        ),
      remove: (input, requestOptions) =>
        request(
          {
            method: "DELETE",
            path: `/api/worktree`,
            body: { projectID: input.projectID, directory: input.directory, force: input.force },
            successStatus: 204,
            declaredStatuses: [400, 401, 404],
            empty: true,
          },
          requestOptions,
        ),
      refresh: (input, requestOptions) =>
        request(
          {
            method: "POST",
            path: `/api/worktree/refresh`,
            body: { projectID: input.projectID },
            successStatus: 204,
            declaredStatuses: [400, 401, 404],
            empty: true,
          },
          requestOptions,
        ),
    },
    vcs: {
      init: (input, requestOptions) =>
        request(
          {
            method: "POST",
            path: `/api/vcs/init`,
            query: { location: input?.location, provider: input?.provider },
            successStatus: 204,
            declaredStatuses: [400, 401, 404, 409, 501, 503],
            empty: true,
          },
          requestOptions,
        ),
      get: (input, requestOptions) =>
        request(
          {
            method: "GET",
            path: `/api/vcs`,
            query: { location: input?.location },
            successStatus: 200,
            declaredStatuses: [400, 401, 404],
            empty: false,
          },
          requestOptions,
        ),
      base: (input, requestOptions) =>
        request(
          {
            method: "GET",
            path: `/api/vcs/base`,
            query: { location: input?.location },
            successStatus: 200,
            declaredStatuses: [400, 401, 404, 503],
            empty: false,
          },
          requestOptions,
        ),
      status: (input, requestOptions) =>
        request(
          {
            method: "GET",
            path: `/api/vcs/status`,
            query: { location: input?.location },
            successStatus: 200,
            declaredStatuses: [400, 401, 404],
            empty: false,
          },
          requestOptions,
        ),
      branch: {
        list: (input, requestOptions) =>
          request(
            {
              method: "GET",
              path: `/api/vcs/branch`,
              query: { location: input?.location, search: input?.search, limit: input?.limit },
              successStatus: 200,
              declaredStatuses: [400, 401, 404],
              empty: false,
            },
            requestOptions,
          ),
      },
      diff: (input, requestOptions) =>
        request(
          {
            method: "GET",
            path: `/api/vcs/diff`,
            query: {
              location: input.location,
              mode: input.mode,
              base: input.base,
              context: input.context,
              untracked: input.untracked,
            },
            successStatus: 200,
            declaredStatuses: [400, 401, 404, 503],
            empty: false,
          },
          requestOptions,
        ),
    },
    debug: {
      heapDump: (input, requestOptions) => raw.debug.heapDump(input as never, requestOptions) as never,
      location: {
        list: (requestOptions) => raw.debug.locationList(requestOptions) as never,
        evict: (input, requestOptions) => raw.debug.locationDelete(input as never, requestOptions),
      },
    },
    websearch: {
      providers: (input, requestOptions) => raw.websearch.providers(input as never, requestOptions) as never,
      query: (input, requestOptions) => raw.websearch.query(input as never, requestOptions) as never,
    },
    session,
    generate: {
      text: (input, requestOptions) => raw.generate.text(input as never, requestOptions),
      image: (input, requestOptions) => raw.generate.image(input as never, requestOptions) as never,
      decisions: (input, requestOptions) => raw.generate.decisions(input as never, requestOptions) as never,
    },
    voice: {
      models: (requestOptions) => raw["server.voice"].models(requestOptions) as never,
      session: (input, requestOptions) => raw["server.voice"].session(input as never, requestOptions) as never,
    },
    config: {
      get: (input, requestOptions) => raw.config.get(input as never, requestOptions) as never,
      shells: (requestOptions) => raw.config.shells(requestOptions) as never,
      update: (input, requestOptions) =>
        raw.config.update(
          { ...input, shell: typeof input.shell === "string" ? input.shell : undefined } as never,
          requestOptions,
        ),
    },
    migration: {
      v1: {
        status: (requestOptions) => raw.experimental.migrationStatus(requestOptions) as never,
      },
    },
    usage: {
      limits: (input, requestOptions) => raw["server.usage"].limits(input as never, requestOptions) as never,
    },
  }
  return legacy
}

function normalizePromptInput(input: unknown) {
  if (!input || typeof input !== "object") return input
  const value = input as {
    files?: ReadonlyArray<Record<string, unknown>>
    agents?: ReadonlyArray<Record<string, unknown>>
  }
  const files = value.files?.map((file) => {
    const { mention, source, ...rest } = file
    const next = mention ?? (isSource(source) ? source : undefined)
    return next === undefined ? rest : { ...rest, source: next }
  })
  const agents = value.agents?.map((agent) => {
    const { mention, source, ...rest } = agent
    const next = mention ?? (isSource(source) ? source : undefined)
    return next === undefined ? rest : { ...rest, source: next }
  })
  return { ...value, files, agents }
}

function isSource(value: unknown): value is { start: number; end: number; text: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "start" in value &&
    "end" in value &&
    "text" in value &&
    typeof (value as { text?: unknown }).text === "string"
  )
}

function bytesToBase64(bytes: unknown): string {
  if (typeof bytes === "string") return bytes
  const view =
    bytes instanceof Uint8Array
      ? bytes
      : bytes instanceof ArrayBuffer
        ? new Uint8Array(bytes)
        : ArrayBuffer.isView(bytes)
          ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
          : new Uint8Array()
  let binary = ""
  const chunk = 0x8000
  for (let index = 0; index < view.length; index += chunk) {
    binary += String.fromCharCode(...view.subarray(index, index + chunk))
  }
  return btoa(binary)
}
