import { afterEach, describe, expect, mock, spyOn, test } from "bun:test"
import { CoderrupeeClient } from "@coderrupee/sdk/v2"
import { continueBase } from "@/cli/cmd/run"
import { runInteractiveLocalMode, runInteractiveMode } from "@/cli/cmd/run/runtime"
import type { LifecycleInput } from "@/cli/cmd/run/runtime.lifecycle"
import type { FooterApi, FooterEvent, RunProvider } from "@/cli/cmd/run/types"

type SessionMessage = NonNullable<Awaited<ReturnType<CoderrupeeClient["session"]["messages"]>>["data"]>[number]

const provider: RunProvider = {
  id: "openai",
  name: "OpenAI",
  source: "api",
  env: [],
  options: {},
  models: {
    "gpt-5": {
      id: "gpt-5",
      providerID: "openai",
      api: {
        id: "openai",
        url: "https://openai.test",
        npm: "@ai-sdk/openai",
      },
      name: "Little Frank",
      capabilities: {
        temperature: true,
        reasoning: true,
        attachment: true,
        toolcall: true,
        input: {
          text: true,
          audio: false,
          image: false,
          video: false,
          pdf: false,
        },
        output: {
          text: true,
          audio: false,
          image: false,
          video: false,
          pdf: false,
        },
        interleaved: false,
      },
      cost: {
        input: 0,
        output: 0,
        cache: {
          read: 0,
          write: 0,
        },
      },
      limit: {
        context: 128000,
        output: 8192,
      },
      status: "active",
      options: {},
      headers: {},
      release_date: "2026-01-01",
    },
  },
}

const transportProviders: RunProvider[][] = []

function defer<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

function ok<T>(data: T) {
  return Promise.resolve({
    data,
    error: undefined,
    request: new Request("https://coderrupee.test"),
    response: new Response(),
  })
}

function footer(record?: { events: FooterEvent[]; appends: unknown[] }): FooterApi {
  let closed = false
  const closes = new Set<() => void>()

  const notify = () => {
    for (const fn of closes) fn()
  }

  return {
    get isClosed() {
      return closed
    },
    onPrompt: () => () => {},
    onQueuedRemove: () => () => {},
    onClose(fn) {
      if (closed) {
        fn()
        return () => {}
      }

      closes.add(fn)
      return () => {
        closes.delete(fn)
      }
    },
    event(next) {
      record?.events.push(next)
    },
    append(commit) {
      record?.appends.push(commit)
    },
    idle() {
      return Promise.resolve()
    },
    close() {
      if (closed) {
        return
      }

      closed = true
      notify()
    },
    destroy() {
      if (closed) {
        return
      }

      closed = true
      notify()
    },
  }
}

afterEach(() => {
  mock.restore()
  transportProviders.length = 0
})

describe("run interactive runtime", () => {
  test("waits for provider metadata before eager replay transport bootstrap", async () => {
    const providersStarted = defer<void>()
    const providers = defer<void>()

    const sdk = new CoderrupeeClient()
    spyOn(sdk.config, "providers").mockImplementation(async () => {
      providersStarted.resolve()
      await providers.promise
      return ok({ providers: [provider], default: {} })
    })
    spyOn(sdk.session, "messages").mockImplementation(() =>
      ok([
        {
          info: {
            id: "msg-user-1",
            sessionID: "ses-1",
            role: "user",
            time: {
              created: 1,
            },
            agent: "build",
            model: {
              providerID: "openai",
              modelID: "gpt-5",
              variant: undefined,
            },
          },
          parts: [
            {
              id: "part-user-1",
              sessionID: "ses-1",
              messageID: "msg-user-1",
              type: "text",
              text: "hello",
            },
          ],
        } satisfies SessionMessage,
      ]),
    )
    spyOn(sdk.session, "get").mockRejectedValue(new Error("not needed"))
    spyOn(sdk.app, "agents").mockImplementation(() => ok([]))
    spyOn(sdk.experimental.resource, "list").mockImplementation(() => ok({}))
    spyOn(sdk.command, "list").mockImplementation(() => ok([]))

    const task = runInteractiveMode(
      {
        sdk,
        directory: "/tmp",
        sessionID: "ses-1",
        sessionTitle: "Session",
        resume: true,
        replay: true,
        replayLimit: 100,
        agent: "build",
        model: {
          providerID: "openai",
          modelID: "gpt-5",
        },
        variant: undefined,
        files: [],
        thinking: true,
        backgroundSubagents: false,
      },
      {
        createRuntimeLifecycle: async () => ({
          footer: footer(),
          onResize: () => () => {},
          refreshTheme: () => {},
          resetForReplay: () => Promise.resolve(),
          close: () => Promise.resolve(),
        }),
        streamTransport: Promise.resolve({
          createSessionTransport: async (input: { providers?: () => RunProvider[]; footer: FooterApi }) => {
            transportProviders.push(input.providers?.() ?? [])
            setTimeout(() => {
              input.footer.close()
            }, 0)
            return {
              runPromptTurn: async () => {},
              selectSubagent: () => {},
              replayOnResize: async () => false,
              close: async () => {},
            }
          },
          formatUnknownError: (error: unknown) => (error instanceof Error ? error.message : String(error)),
        }),
      },
    )

    await providersStarted.promise

    expect(transportProviders).toEqual([])

    providers.resolve()

    await task

    expect(transportProviders).toEqual([[provider]])
  })

  test("forks at the last user message and restores its prompt", async () => {
    const record = { events: [] as FooterEvent[], appends: [] as unknown[] }
    const transportReady = defer<void>()
    const forked: Array<{ sessionID: string; messageID?: string }> = []
    let lifecycle: LifecycleInput | undefined

    const user = (id: string, text: string): SessionMessage => ({
      info: {
        id,
        sessionID: "ses-1",
        role: "user",
        time: {
          created: 1,
        },
        agent: "build",
        model: {
          providerID: "openai",
          modelID: "gpt-5",
          variant: undefined,
        },
      },
      parts: [
        {
          id: `part-${id}`,
          sessionID: "ses-1",
          messageID: id,
          type: "text",
          text,
        },
      ],
    })

    const sdk = new CoderrupeeClient()
    spyOn(sdk.config, "providers").mockImplementation(() => ok({ providers: [provider], default: {} }))
    spyOn(sdk.session, "messages").mockImplementation(() => ok([user("msg-user-1", "hello"), user("msg-user-2", "second")]))
    spyOn(sdk.session, "fork").mockImplementation((parameters) => {
      forked.push(parameters)
      return ok({
        id: "ses-2",
        slug: "s-2",
        projectID: "p-1",
        directory: "/tmp",
        title: "Forked",
        version: "test",
        time: {
          created: 1,
          updated: 1,
        },
      })
    })
    spyOn(sdk.session, "get").mockRejectedValue(new Error("not needed"))
    spyOn(sdk.app, "agents").mockImplementation(() => ok([]))
    spyOn(sdk.experimental.resource, "list").mockImplementation(() => ok({}))
    spyOn(sdk.command, "list").mockImplementation(() => ok([]))

    const footerApi = footer(record)
    const task = runInteractiveMode(
      {
        sdk,
        directory: "/tmp",
        sessionID: "ses-1",
        sessionTitle: "Session",
        resume: true,
        replay: true,
        replayLimit: 100,
        agent: "build",
        model: {
          providerID: "openai",
          modelID: "gpt-5",
        },
        variant: undefined,
        files: [],
        thinking: true,
        backgroundSubagents: false,
      },
      {
        createRuntimeLifecycle: async (input) => {
          lifecycle = input
          return {
            footer: footerApi,
            onResize: () => () => {},
            refreshTheme: () => {},
            resetForReplay: () => Promise.resolve(),
            close: () => Promise.resolve(),
          }
        },
        streamTransport: Promise.resolve({
          createSessionTransport: async () => {
            transportReady.resolve()
            return {
              runPromptTurn: async () => {},
              selectSubagent: () => {},
              replayOnResize: async () => false,
              close: async () => {},
            }
          },
          formatUnknownError: (error: unknown) => (error instanceof Error ? error.message : String(error)),
        }),
      },
    )

    await transportReady.promise
    const prompt = await lifecycle?.onFork?.()

    expect(prompt?.text).toBe("second")
    expect(forked).toEqual([{ sessionID: "ses-1", messageID: "msg-user-2" }])
    expect(record.appends).toContainEqual(expect.objectContaining({ text: "forked session ses-2" }))

    footerApi.close()
    await task
  })

  test("refuses to fork a session without a user message", async () => {
    const record = { events: [] as FooterEvent[], appends: [] as unknown[] }
    const transportReady = defer<void>()
    const forked: Array<{ sessionID: string }> = []
    let lifecycle: LifecycleInput | undefined

    const sdk = new CoderrupeeClient()
    spyOn(sdk.config, "providers").mockImplementation(() => ok({ providers: [provider], default: {} }))
    spyOn(sdk.session, "messages").mockImplementation(() => ok([]))
    spyOn(sdk.session, "fork").mockImplementation((parameters) => {
      forked.push(parameters)
      return ok({
        id: "ses-2",
        slug: "s-2",
        projectID: "p-1",
        directory: "/tmp",
        title: "Forked",
        version: "test",
        time: {
          created: 1,
          updated: 1,
        },
      })
    })
    spyOn(sdk.session, "get").mockRejectedValue(new Error("not needed"))
    spyOn(sdk.app, "agents").mockImplementation(() => ok([]))
    spyOn(sdk.experimental.resource, "list").mockImplementation(() => ok({}))
    spyOn(sdk.command, "list").mockImplementation(() => ok([]))

    const footerApi = footer(record)
    const task = runInteractiveMode(
      {
        sdk,
        directory: "/tmp",
        sessionID: "ses-1",
        sessionTitle: "Session",
        resume: true,
        replay: true,
        replayLimit: 100,
        agent: "build",
        model: {
          providerID: "openai",
          modelID: "gpt-5",
        },
        variant: undefined,
        files: [],
        thinking: true,
        backgroundSubagents: false,
      },
      {
        createRuntimeLifecycle: async (input) => {
          lifecycle = input
          return {
            footer: footerApi,
            onResize: () => () => {},
            refreshTheme: () => {},
            resetForReplay: () => Promise.resolve(),
            close: () => Promise.resolve(),
          }
        },
        streamTransport: Promise.resolve({
          createSessionTransport: async () => {
            transportReady.resolve()
            return {
              runPromptTurn: async () => {},
              selectSubagent: () => {},
              replayOnResize: async () => false,
              close: async () => {},
            }
          },
          formatUnknownError: (error: unknown) => (error instanceof Error ? error.message : String(error)),
        }),
      },
    )

    await transportReady.promise
    const prompt = await lifecycle?.onFork?.()

    expect(prompt).toBeUndefined()
    expect(forked).toEqual([])
    expect(record.events).toContainEqual(
      expect.objectContaining({ type: "stream.patch", patch: expect.objectContaining({ status: "nothing to fork yet" }) }),
    )

    footerApi.close()
    await task
  })

  test("rebinds local mode to the session's worktree directory once known", async () => {
    const worktree = "/repo/.coderrupee/worktree/cr-grace-team"
    const transportDirectories: string[] = []
    const queriedDirectories: string[] = []
    let reboundSdk: CoderrupeeClient | undefined

    const fetch = (async (input: RequestInfo | URL) => {
      const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url)
      const directory = url.searchParams.get("directory")
      if (directory) queriedDirectories.push(directory)
      const data = url.pathname === "/config/providers" ? { providers: [provider], default: {} } : {}
      return Response.json(data)
    }) as typeof globalThis.fetch

    const footerApi = footer()
    const task = runInteractiveLocalMode(
      {
        directory: "/repo",
        fetch,
        resolveAgent: async () => "build",
        session: async () => ({ id: "ses-1", title: "Team", directory: worktree }),
        share: async () => {},
        agent: "build",
        model: undefined,
        variant: undefined,
        files: [],
        thinking: true,
        backgroundSubagents: false,
      },
      {
        createRuntimeLifecycle: async () => ({
          footer: footerApi,
          onResize: () => () => {},
          refreshTheme: () => {},
          resetForReplay: () => Promise.resolve(),
          close: () => Promise.resolve(),
        }),
        streamTransport: Promise.resolve({
          createSessionTransport: async (transportInput: { sdk: CoderrupeeClient; directory?: string }) => {
            reboundSdk = transportInput.sdk
            transportDirectories.push(transportInput.directory ?? "")
            setTimeout(() => {
              footerApi.close()
            }, 0)
            return {
              runPromptTurn: async () => {},
              selectSubagent: () => {},
              replayOnResize: async () => false,
              close: async () => {},
            }
          },
          formatUnknownError: (error: unknown) => (error instanceof Error ? error.message : String(error)),
        }),
      },
    )

    await task

    expect(transportDirectories).toEqual([worktree])
    // Requests issued through the rebound client carry the session directory.
    await reboundSdk?.config.providers({})
    expect(queriedDirectories.at(-1)).toBe(worktree)
  })

  test("--continue falls back to a worktree sandbox when the launch directory has no session", async () => {
    const worktree = "/repo/.coderrupee/worktree/cr-grace-team"

    const launch = new CoderrupeeClient()
    spyOn(launch.session, "list").mockImplementation(() => ok([]))
    spyOn(launch.worktree, "list").mockImplementation(() => ok([worktree]))

    const probes: string[] = []
    const rebound = new CoderrupeeClient()
    spyOn(rebound.session, "list").mockImplementation(() =>
      ok([
        {
          id: "ses-wt-1",
          slug: "wt",
          projectID: "p-1",
          directory: worktree,
          title: "Worktree session",
          version: "test",
          time: { created: 1, updated: 1 },
        },
      ]),
    )

    const hit = await continueBase({
      sdk: launch,
      rebind: (directory) => {
        probes.push(directory)
        return rebound
      },
      launch: "/repo",
    })

    expect(hit?.session).toEqual({ id: "ses-wt-1", title: "Worktree session", directory: worktree })
    expect(hit?.sdk).toBe(rebound)
    expect(probes).toEqual([worktree])
  })
})
