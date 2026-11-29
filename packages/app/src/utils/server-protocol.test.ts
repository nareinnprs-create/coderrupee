import { describe, expect, test } from "bun:test"
import { detectServerProtocol } from "./server-protocol"

function respond(routes: Record<string, unknown>, status = 200) {
  const calls: Array<{ url: string; authorization: string | null }> = []
  const fetch = (async (input: string | URL, init?: RequestInit) => {
    const url = String(input)
    calls.push({ url, authorization: new Headers(init?.headers).get("authorization") })
    const path = new URL(url).pathname
    if (!(path in routes)) return new Response("not found", { status: 404 })
    const body = routes[path]
    return new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    })
  }) as unknown as typeof globalThis.fetch
  return { fetch, calls }
}

const server = { url: "http://127.0.0.1:4096" }

describe("detectServerProtocol", () => {
  test("reports v1 when the legacy health route answers healthy", async () => {
    const { fetch, calls } = respond({ "/global/health": { healthy: true } })
    expect(await detectServerProtocol(server, fetch)).toBe("v1")
    expect(calls).toHaveLength(1)
  })

  test("reports v2 when the current health route answers with a pid", async () => {
    const { fetch } = respond({ "/api/health": { healthy: true, pid: 42 } })
    expect(await detectServerProtocol(server, fetch)).toBe("v2")
  })

  test("reports v1 when only the current health route answers healthy", async () => {
    const { fetch } = respond({ "/api/health": { healthy: true } })
    expect(await detectServerProtocol(server, fetch)).toBe("v1")
  })

  test("falls back to v2 when neither route answers", async () => {
    const { fetch } = respond({})
    expect(await detectServerProtocol(server, fetch)).toBe("v2")
  })

  test("ignores non-JSON answers", async () => {
    const fetch = (async (input: string | URL) => {
      const path = new URL(String(input)).pathname
      if (path === "/global/health") return new Response("<html>healthy</html>", { status: 200 })
      return new Response(JSON.stringify({ pid: 1 }), { headers: { "content-type": "application/json" } })
    }) as unknown as typeof globalThis.fetch
    expect(await detectServerProtocol(server, fetch)).toBe("v2")
  })

  test("sends basic auth from the stored credentials", async () => {
    const { fetch, calls } = respond({ "/global/health": { healthy: true } })
    await detectServerProtocol({ ...server, username: "coderrupee", password: "secret" }, fetch)
    expect(calls[0]?.authorization).toBe(`Basic ${btoa("coderrupee:secret")}`)
  })
})
