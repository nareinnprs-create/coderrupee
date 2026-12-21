import { describe, expect, test } from "bun:test"
import {
  getPushState,
  parsePushState,
  PUSH_CONTRACT,
  registerPushDevice,
  removePushDevice,
  removePushSessionBell,
  setPushSessionBell,
  setPushSettings,
  updatePushDevice,
} from "./api"

/* oxlint-disable anti-slop/require-safety-comment-for-type-assertion, anti-slop/no-chained-type-assertions, typescript-eslint/no-unsafe-type-assertion -- minimal fetch fixtures */

describe("push registry API", () => {
  test("normalizes Push.State with devices, session bells and settings", () => {
    const created = Date.parse("2026-12-20T00:00:00Z")
    const until = Date.parse("2026-12-22T00:00:00Z")
    const state = parsePushState({
      location: { directory: "/repo" },
      data: {
        devices: [
          { id: "dev_1", platform: "ios", name: "Phone", token: "tok", time: { created, updated: created } },
          { id: "dev_2", platform: "web", endpoint: "https://push.example/sub" },
          { id: "dev_3", platform: "desktop", name: "Workstation" },
        ],
        sessions: [
          { sessionID: "ses_1", level: "none", until },
          { sessionID: "ses_2", level: "attention" },
        ],
        settings: { paused: true, until },
      },
    })

    expect(state).toEqual({
      devices: [
        { id: "dev_1", platform: "ios", name: "Phone", token: "tok", created, updated: created },
        { id: "dev_2", platform: "web", endpoint: "https://push.example/sub" },
        { id: "dev_3", platform: "desktop", name: "Workstation" },
      ],
      sessions: [
        { sessionID: "ses_1", level: "none", until },
        { sessionID: "ses_2", level: "attention" },
      ],
      settings: { paused: true, until },
    })
    expect(parsePushState("nope")).toEqual({ devices: [], sessions: [], settings: { paused: false } })
  })

  test("reads state and mutates devices, settings and session bells with auth", async () => {
    const requests: Array<{ method: string; path: string; body?: string; auth: string | null }> = []
    const fetchImpl = (async (input: string, init?: RequestInit) => {
      const url = new URL(input)
      requests.push({
        method: init?.method ?? "GET",
        path: url.pathname,
        body: typeof init?.body === "string" ? init.body : undefined,
        auth: new Headers(init?.headers).get("authorization"),
      })

      if (init?.method === "GET") {
        return Response.json({ data: { devices: [{ id: "dev_1", platform: "web", name: "Browser" }], sessions: [], settings: { paused: false } } })
      }
      if (init?.method === "POST") return Response.json({ data: { id: "dev_1", platform: "web", name: "Browser" } })
      if (init?.method === "DELETE") return new Response(null, { status: 204 })

      return Response.json({ data: { paused: true } })
    }) as unknown as typeof fetch
    const base = { baseUrl: "https://server.example", password: "secret", fetch: fetchImpl }

    expect(await getPushState(base)).toEqual({
      status: "ok",
      value: {
        devices: [{ id: "dev_1", platform: "web", name: "Browser" }],
        sessions: [],
        settings: { paused: false },
      },
    })
    expect(await registerPushDevice({ ...base, input: { platform: "web", name: "Browser" } })).toEqual({
      status: "ok",
      value: { id: "dev_1", platform: "web", name: "Browser" },
    })
    expect(await updatePushDevice({ ...base, id: "dev_1", patch: { name: "Renamed" } })).toMatchObject({ status: "ok" })
    expect(await removePushDevice({ ...base, id: "dev_1" })).toEqual({ status: "ok", value: undefined })
    expect(await setPushSettings({ ...base, settings: { paused: true } })).toMatchObject({ status: "ok" })
    expect(await setPushSessionBell({ ...base, sessionID: "ses_1", level: "none", until: 123 })).toMatchObject({
      status: "ok",
    })
    expect(await removePushSessionBell({ ...base, sessionID: "ses_1" })).toEqual({ status: "ok", value: undefined })

    expect(requests.map((request) => `${request.method} ${request.path}`)).toEqual([
      "GET /api/experimental/push",
      "POST /api/experimental/push/device",
      "PATCH /api/experimental/push/device/dev_1",
      "DELETE /api/experimental/push/device/dev_1",
      "PUT /api/experimental/push/settings",
      "PUT /api/experimental/push/session/ses_1",
      "DELETE /api/experimental/push/session/ses_1",
    ])
    expect(requests.every((request) => request.auth === `Basic ${btoa("coderrupee:secret")}`)).toBe(true)
    expect(JSON.parse(requests[5]?.body ?? "{}")).toEqual({ level: "none", until: 123 })
  })

  test("reports the required contract when the registry endpoint is missing", async () => {
    const result = await getPushState({
      baseUrl: "https://server.example",
      fetch: (async () => new Response(null, { status: 404 })) as unknown as typeof fetch,
    })

    expect(result).toEqual({ status: "unsupported", required: PUSH_CONTRACT })
  })

  test("falls back across paths and methods, and surfaces server errors", async () => {
    const seen: string[] = []
    const result = await updatePushDevice({
      baseUrl: "https://server.example",
      id: "dev_1",
      patch: { name: "Renamed" },
      fetch: (async (input: string, init?: RequestInit) => {
        seen.push(`${init?.method ?? "GET"} ${new URL(input).pathname}`)

        if (init?.method === "PATCH") return new Response(null, { status: 405 })

        return Response.json({ message: "Device not found" }, { status: 404 })
      }) as unknown as typeof fetch,
    })

    expect(seen).toEqual([
      "PATCH /api/experimental/push/device/dev_1",
      "PATCH /api/experimental/push/devices/dev_1",
      "PUT /api/experimental/push/device/dev_1",
      "PUT /api/experimental/push/devices/dev_1",
    ])
    expect(result).toEqual({ status: "unsupported", required: PUSH_CONTRACT })

    const failure = await getPushState({
      baseUrl: "https://server.example",
      fetch: (async () => Response.json({ message: "Registry unavailable" }, { status: 503 })) as unknown as typeof fetch,
    })

    expect(failure).toEqual({ status: "error", message: "Registry unavailable" })
  })
})
