import { describe, expect, test } from "bun:test"
import {
  createExperimentalClient,
  ExperimentalApiError,
  isUnsupportedError,
  normalizeAutomations,
  normalizeContextRaw,
  normalizeContextUsage,
  normalizePushState,
  normalizeSecrets,
} from "./experimental-api"

type Call = { method: string; url: string; headers: Headers; body: unknown }

function client(response: (call: Call) => Response | Promise<Response>) {
  const calls: Call[] = []
  const api = createExperimentalClient({
    http: () => ({ url: "https://server.example/prefix/", password: "secret" }),
    fetch: (async (input: string | URL | Request, init?: RequestInit) => {
      const call: Call = {
        method: init?.method ?? "GET",
        url: String(input),
        headers: new Headers(init?.headers),
        body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
      }

      calls.push(call)
      return response(call)
    }) as typeof fetch,
  })

  return { api, calls }
}

describe("experimental api client", () => {
  test("calls canonical automation routes and maps UI input to backend payloads", async () => {
    const { api, calls } = client((call) => {
      if (call.method === "GET") {
        return Response.json([
          {
            id: "a1",
            sessionID: "ses_1",
            name: "Morning",
            status: "active",
            trigger: { type: "event", server: "local", event: "session.idle" },
            tz: "UTC",
            action: { type: "prompt", prompt: "Hi", agent: "general", session: "ses_1" },
            nextDueAt: 100,
            runCount: 2,
            running: false,
            lastOutcome: "fired",
            lastOutput: "ok",
            timeout: 30,
            expires: 200,
            audit: [{ at: 1, outcome: "fired", action: "prompt", detail: "done" }],
          },
        ])
      }
      if (call.method === "PATCH") return Response.json({ id: "a1", name: "Updated", status: "paused" })
      return Response.json({ id: "a1", name: "Morning", status: "paused" })
    })

    const list = await api.automations.list()
    expect(list).toEqual([
      {
        id: "a1",
        sessionID: "ses_1",
        name: "Morning",
        enabled: true,
        trigger: {
          type: "event",
          cron: undefined,
          tz: undefined,
          every: undefined,
          at: undefined,
          server: "local",
          event: "session.idle",
          args: undefined,
        },
        tz: "UTC",
        action: {
          type: "prompt",
          prompt: "Hi",
          session: "ses_1",
          agent: "general",
          code: undefined,
          command: undefined,
          timeout: undefined,
        },
        status: "active",
        nextDueAt: 100,
        runCount: 2,
        running: false,
        lastOutcome: "fired",
        lastOutput: "ok",
        timeout: 30,
        expires: 200,
        audit: [{ at: 1, outcome: "fired", action: "prompt", detail: "done" }],
      },
    ])

    const created = await api.automations.create({
      name: "Morning",
      enabled: false,
      trigger: { type: "event", event: "session.idle" },
      action: { type: "prompt", prompt: "Hi", session: "ses_1" },
    })
    expect(created?.enabled).toBe(false)
    await api.automations.update("a/1", {
      name: "Updated",
      action: { type: "shell", command: "echo hi", timeout: 15 },
    })
    await api.automations.pause("a/1")
    await api.automations.resume("a1")
    await api.automations.run("a1")
    await api.automations.remove("a1")

    expect(calls.map((call) => [call.method, call.url])).toEqual([
      ["GET", "https://server.example/prefix/api/automation"],
      ["POST", "https://server.example/prefix/api/automation"],
      ["PATCH", "https://server.example/prefix/api/automation/a%2F1"],
      ["POST", "https://server.example/prefix/api/automation/a%2F1/pause"],
      ["POST", "https://server.example/prefix/api/automation/a1/resume"],
      ["POST", "https://server.example/prefix/api/automation/a1/run"],
      ["DELETE", "https://server.example/prefix/api/automation/a1"],
    ])
    expect(calls[0]?.headers.get("authorization")).toBe(`Basic ${btoa("coderrupee:secret")}`)
    expect(calls[1]?.body).toEqual({
      sessionID: "ses_1",
      name: "Morning",
      trigger: { type: "event", server: "local", event: "session.idle" },
      action: { type: "prompt", prompt: "Hi", session: "ses_1" },
    })
    expect(calls[2]?.body).toEqual({
      name: "Updated",
      action: { type: "shell", command: "echo hi", timeout: 15 },
    })
  })

  test("maps secret routes to project IDs and deletes by secret ID", async () => {
    const { api, calls } = client((call) => {
      if (call.method === "GET") {
        return Response.json([
          {
            id: "sec_1",
            name: "TOKEN",
            scope: "project",
            projectID: "proj_1",
            masked: "••••••",
            bytes: 12,
            value: "super-secret",
            time: { created: 10, updated: 20 },
          },
        ])
      }
      return Response.json({})
    })

    const rows = await api.secrets.list("project", "proj_1")
    expect(rows).toEqual([
      {
        id: "sec_1",
        name: "TOKEN",
        scope: "project",
        projectID: "proj_1",
        masked: "••••••",
        bytes: 12,
        updatedAt: 20,
        createdAt: 10,
      },
    ])
    expect(JSON.stringify(rows)).not.toContain("super-secret")

    await api.secrets.set({ name: "TOKEN", value: "v", scope: "project", projectID: "proj_1" })
    await api.secrets.remove({ secretID: "sec/1" })

    expect(calls.map((call) => [call.method, call.url])).toEqual([
      ["GET", "https://server.example/prefix/api/secret?scope=project&projectID=proj_1"],
      ["PUT", "https://server.example/prefix/api/secret"],
      ["DELETE", "https://server.example/prefix/api/secret/sec%2F1"],
    ])
    expect(calls[1]?.body).toEqual({ name: "TOKEN", value: "v", scope: "project", projectID: "proj_1" })
  })

  test("normalizes push state and uses the documented push routes", async () => {
    const { api, calls } = client((call) => {
      if (call.url.endsWith("/api/experimental/push") && call.method === "GET") {
        return Response.json({
          settings: { paused: true, until: 500 },
          devices: [
            {
              id: "dev_1",
              platform: "desktop",
              token: "token",
              endpoint: "https://push.example",
              name: "Laptop",
              time: { created: 10, updated: 20 },
            },
            { name: "missing id" },
          ],
          sessions: [
            { sessionID: "s1", level: "attention", until: 100 },
            "s2",
            2,
          ],
        })
      }
      if (call.method === "POST" || call.method === "PATCH") {
        return Response.json({
          id: "dev_1",
          platform: call.body && typeof call.body === "object" && "platform" in call.body ? (call.body as { platform: string }).platform : "desktop",
          name: "Laptop",
          time: { created: 10, updated: 20 },
        })
      }
      return Response.json({})
    })

    const state = await api.push.get()
    expect(state).toEqual({
      settings: { paused: true, pausedUntil: 500 },
      devices: [
        {
          id: "dev_1",
          name: "Laptop",
          platform: "desktop",
          token: "token",
          endpoint: "https://push.example",
          lastSeenAt: 20,
          createdAt: 10,
          updatedAt: 20,
          time: { created: 10, updated: 20 },
          sessions: undefined,
        },
      ],
      sessions: ["s1", "s2"],
    })

    await api.push.settingsSet({ paused: true, pausedUntil: 10 })
    const registered = await api.push.deviceRegister({ name: "Phone", platform: "desktop", token: "t" })
    expect(registered?.platform).toBe("desktop")
    await api.push.deviceUpdate({ id: "dev_1", name: "Renamed" })
    await api.push.deviceRemove("dev/1")
    await api.push.sessionSet({ sessionID: "s1", level: "attention", until: 20 })
    await api.push.sessionRemove({ sessionID: "s1" })
    await api.push.deviceSessionSet({ deviceID: "dev_1", sessionID: "s1", level: "none" })
    await api.push.deviceSessionRemove({ deviceID: "dev_1", sessionID: "s1" })

    expect(calls.map((call) => [call.method, new URL(call.url).pathname + new URL(call.url).search])).toEqual([
      ["GET", "/prefix/api/experimental/push"],
      ["PUT", "/prefix/api/experimental/push/settings"],
      ["POST", "/prefix/api/experimental/push/device"],
      ["PATCH", "/prefix/api/experimental/push/device/dev_1"],
      ["DELETE", "/prefix/api/experimental/push/device/dev%2F1"],
      ["PUT", "/prefix/api/experimental/push/session/s1"],
      ["DELETE", "/prefix/api/experimental/push/session/s1"],
      ["PUT", "/prefix/api/experimental/push/device/dev_1/session/s1"],
      ["DELETE", "/prefix/api/experimental/push/device/dev_1/session/s1"],
    ])
    expect(calls[1]?.body).toEqual({ paused: true, until: 10 })
    expect(calls[2]?.body).toEqual({ platform: "desktop", name: "Phone", token: "t" })
    expect(calls[3]?.body).toEqual({ name: "Renamed" })
    expect(calls[5]?.body).toEqual({ level: "attention", until: 20 })
    expect(calls[7]?.body).toEqual({ level: "none" })
  })

  test("calls context usage and raw routes and normalizes tolerant payloads", async () => {
    const { api, calls } = client((call) => {
      if (call.url.endsWith("/context/usage")) {
        return Response.json({
          data: {
            messages: 3,
            tokens: { input: 1, output: 2, reasoning: 3, cache: { read: 4, write: 5 } },
            contextTokens: 15,
            cost: 0.5,
          },
        })
      }
      if (call.url.endsWith("/context/raw")) return Response.json({ data: [{ id: "m1" }] })
      return Response.json({})
    })

    await expect(api.session.contextUsage("s/1")).resolves.toEqual({
      messages: 3,
      tokens: { input: 1, output: 2, reasoning: 3, cache: { read: 4, write: 5 } },
      contextTokens: 15,
      cost: 0.5,
    })
    await expect(api.session.contextRaw("s1")).resolves.toEqual([{ id: "m1" }])
    expect(calls.map((call) => [call.method, new URL(call.url).pathname])).toEqual([
      ["GET", "/prefix/api/experimental/session/s%2F1/context/usage"],
      ["GET", "/prefix/api/experimental/session/s1/context/raw"],
    ])

    expect(normalizeContextUsage({ data: { messages: 2 } })).toEqual({
      messages: 2,
      tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
      contextTokens: 0,
      cost: 0,
    })
    expect(normalizeContextRaw([{ id: "m2" }])).toEqual([{ id: "m2" }])
  })

  test("marks missing endpoints as unsupported and reports server errors", async () => {
    const missing = client(() => new Response(null, { status: 404 }))
    let unsupported: unknown
    try {
      await missing.api.secrets.list("global")
    } catch (error) {
      unsupported = error
    }
    expect(isUnsupportedError(unsupported)).toBe(true)

    const invalid = client(() => Response.json({ message: "Invalid cron" }, { status: 400 }))
    await expect(
      invalid.api.automations.create({ name: "x", trigger: { type: "cron", cron: "bad" }, action: { type: "prompt", prompt: "p" } }),
    ).rejects.toMatchObject({ message: "Invalid cron", status: 400, unsupported: false } satisfies Partial<ExperimentalApiError>)
  })

  test("never exposes secret values returned by list responses", () => {
    const rows = normalizeSecrets({
      secrets: [
        { id: "sec_1", name: "TOKEN", value: "super-secret", scope: "global", updatedAt: 10 },
        { key: "OTHER", secret: "hidden" },
        "THIRD",
        { value: "orphan" },
      ],
    })

    expect(rows.map((row) => row.name)).toEqual(["OTHER", "THIRD", "TOKEN"])
    expect(rows.find((row) => row.name === "TOKEN")?.id).toBe("sec_1")
    expect(JSON.stringify(rows)).not.toContain("super-secret")
    expect(JSON.stringify(rows)).not.toContain("hidden")
  })

  test("normalizes tolerant automation and push payloads", () => {
    expect(
      normalizeAutomations({ automations: [{ automationID: "a1", when: { type: "event", event: "session.idle" }, enabled: false }] }),
    ).toEqual([
      expect.objectContaining({
        id: "a1",
        enabled: false,
        trigger: expect.objectContaining({ type: "event", event: "session.idle" }),
      }),
    ])

    expect(
      normalizePushState({
        data: {
          settings: { paused: true, pausedUntil: 500 },
          devices: [{ deviceID: "d1", name: "Phone", lastSeenAt: 40 }, { name: "missing id" }],
          sessions: ["s1", 2],
        },
      }),
    ).toEqual({
      settings: { paused: true, pausedUntil: 500 },
      devices: [
        {
          id: "d1",
          name: "Phone",
          platform: undefined,
          token: undefined,
          endpoint: undefined,
          lastSeenAt: 40,
          createdAt: undefined,
          updatedAt: 40,
          time: { created: undefined, updated: 40 },
          sessions: undefined,
        },
      ],
      sessions: ["s1"],
    })
  })
})
