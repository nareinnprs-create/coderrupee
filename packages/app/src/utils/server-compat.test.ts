import { describe, expect, test } from "bun:test"
import type { ServerApi } from "./server"
import { createCompatibleApi } from "./server-compat"

type Call = { method: string; input: unknown }

// The legacy client is only ever called, so every namespace and method can resolve to another recording spy.
function legacySpy(calls: Call[], path = ""): never {
  const target = function () {}
  return new Proxy(target, {
    get(_, property) {
      if (typeof property === "symbol" || property === "then") return undefined
      return legacySpy(calls, path ? `${path}.${property}` : property)
    },
    apply(_, __, args: unknown[]) {
      calls.push({ method: path, input: args[0] })
      return Promise.resolve({ data: [] })
    },
  }) as never
}

function currentSpy(calls: Call[]) {
  const record = (path: string) => async (input?: unknown) => {
    calls.push({ method: path, input })
    return undefined
  }
  // The compat layer samples these namespaces eagerly, so they have to be plain objects.
  return {
    session: {
      prompt: record("session.prompt"),
      list: record("session.list"),
      update: record("session.update"),
      revert: { commit: record("session.revert.commit") },
    },
    permission: { reply: record("permission.reply") },
    project: {},
    vcs: {},
    file: {},
    pty: {},
    integration: { connect: {}, oauth: {} },
  }
}

function api(protocol: "v1" | "v2", legacyCalls: Call[], currentCalls: Call[]) {
  return createCompatibleApi({
    protocol: Promise.resolve(protocol),
    current: currentSpy(currentCalls) as unknown as ServerApi,
    legacy: () => legacySpy(legacyCalls),
    directory: "C:/project",
  })
}

describe("createCompatibleApi on a v1 server", () => {
  test("routes prompt through the legacy async prompt with the fork-era shape", async () => {
    const legacyCalls: Call[] = []
    const currentCalls: Call[] = []
    const client = api("v1", legacyCalls, currentCalls)

    const result = await client.session.prompt({
      sessionID: "ses_1",
      id: "msg_1",
      text: "hello",
      model: { providerID: "coderrupee", modelID: "model" },
      variant: "max",
      delivery: "queue",
    })

    expect(currentCalls).toEqual([])
    expect(legacyCalls).toEqual([
      {
        method: "session.promptAsync",
        input: {
          sessionID: "ses_1",
          messageID: "msg_1",
          agent: undefined,
          model: { providerID: "coderrupee", modelID: "model" },
          variant: "max",
          parts: [{ type: "text", text: "hello" }],
        },
      },
    ])
    expect(result).toMatchObject({ id: "msg_1", sessionID: "ses_1", type: "user", delivery: "queue" })
  })

  test("maps a roots-only list onto the legacy session list", async () => {
    const legacyCalls: Call[] = []
    const client = api("v1", legacyCalls, [])

    await client.session.list({ parentID: null, limit: 20 })

    expect(legacyCalls).toEqual([
      { method: "session.list", input: { directory: undefined, roots: true, search: undefined, limit: 20 } },
    ])
  })

  test("uses the legacy search list when no directory is given", async () => {
    const legacyCalls: Call[] = []
    const client = api("v1", legacyCalls, [])

    await client.session.list({ search: "flaky", limit: 5 })

    expect(legacyCalls[0]).toEqual({
      method: "experimental.session.list",
      input: { roots: undefined, search: "flaky", limit: 5 },
    })
  })

  test("renames through the legacy update route and answers permissions there too", async () => {
    const legacyCalls: Call[] = []
    const client = api("v1", legacyCalls, [])

    await client.session.update({ sessionID: "ses_1", title: "Renamed" })
    await client.permission.reply({ sessionID: "ses_1", requestID: "per_1", reply: "once" })

    expect(legacyCalls).toEqual([
      { method: "session.update", input: { sessionID: "ses_1", title: "Renamed" } },
      {
        method: "permission.respond",
        input: { sessionID: "ses_1", permissionID: "per_1", response: "once", directory: "C:/project" },
      },
    ])
  })
})

describe("createCompatibleApi on a v2 server", () => {
  test("delegates to the current client and never touches the legacy one", async () => {
    const legacyCalls: Call[] = []
    const currentCalls: Call[] = []
    const client = api("v2", legacyCalls, currentCalls)

    await client.session.prompt({ sessionID: "ses_1", text: "hello" })
    await client.permission.reply({ sessionID: "ses_1", requestID: "per_1", reply: "always" })

    expect(legacyCalls).toEqual([])
    expect(currentCalls).toEqual([
      { method: "session.prompt", input: { sessionID: "ses_1", text: "hello" } },
      { method: "permission.reply", input: { sessionID: "ses_1", requestID: "per_1", reply: "always" } },
    ])
  })
})
