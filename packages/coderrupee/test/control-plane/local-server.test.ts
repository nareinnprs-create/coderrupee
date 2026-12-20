import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { startControlPlane } from "../../src/server/control-plane"
import { call } from "../../src/cli/cmd/control-api"

const TOKEN = "local-service-token"
const original = {
  api: process.env.CODERRUPEE_API_URL,
  token: process.env.CODERRUPEE_SERVICE_TOKEN,
}

let plane: ReturnType<typeof startControlPlane>
let url: string

const get = (path: string, token: string | null = TOKEN) =>
  fetch(`${url}${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {} })

const post = (path: string, body: unknown, token: string | undefined = TOKEN) =>
  fetch(`${url}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  })

beforeAll(() => {
  plane = startControlPlane({ port: 0, serviceToken: TOKEN, dbPath: ":memory:" })
  url = plane.url
  process.env.CODERRUPEE_API_URL = url
  process.env.CODERRUPEE_SERVICE_TOKEN = TOKEN
})

afterAll(() => {
  plane.stop()
  if (original.api === undefined) delete process.env.CODERRUPEE_API_URL
  else process.env.CODERRUPEE_API_URL = original.api
  if (original.token === undefined) delete process.env.CODERRUPEE_SERVICE_TOKEN
  else process.env.CODERRUPEE_SERVICE_TOKEN = original.token
})

describe("local control plane", () => {
  test("guards control routes with the service token while flags stay public", async () => {
    expect((await get("/api/keys", null)).status).toBe(401)
    expect((await get("/api/keys", "wrong")).status).toBe(401)
    expect((await get("/api/keys")).status).toBe(200)

    const flags = await get("/api/flags", null)
    expect(flags.status).toBe(200)
    expect(await flags.json()).toEqual({ flags: {}, updated_at: 0 })

    const put = await fetch(`${url}/api/flags/beta`, {
      method: "PUT",
      headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" },
      body: JSON.stringify({ enabled: true }),
    })
    expect(put.status).toBe(200)
    expect(await (await get("/api/flags", null)).json()).toMatchObject({ flags: { beta: true } })
  })

  test("mints, lists and revokes account keys and attach tokens through the shared client", async () => {
    const key = await call("/api/keys", { method: "POST", body: { owner: "ada@team", label: "laptop" } })
    expect(key.key).toMatch(/^crk_[0-9a-f]{48}$/)
    expect((await call("/api/keys")).keys).toEqual([
      expect.objectContaining({ owner: "ada@team", label: "laptop", revoked_at: null }),
    ])
    expect(await call("/api/keys/revoke", { method: "POST", body: { owner: "ada@team" } })).toEqual({ revoked: 1 })
    expect((await call("/api/keys")).keys[0].revoked_at).toEqual(expect.any(Number))

    const attach = await call("/api/attach/token", {
      method: "POST",
      body: { owner: "ada@team", label: "cli", ttlMs: 60_000 },
    })
    expect(attach.token).toMatch(/^cra_[0-9a-f]{48}$/)
    const verified = await fetch(`${url}/api/attach/verify`, {
      headers: { authorization: `Bearer ${attach.token}` },
    })
    expect(verified.status).toBe(200)
    expect(await verified.json()).toEqual({ owner: "ada@team" })

    expect(await call("/api/attach/revoke", { method: "POST", body: { owner: "ada@team" } })).toEqual({ revoked: 1 })
    const revoked = await fetch(`${url}/api/attach/verify`, {
      headers: { authorization: `Bearer ${attach.token}` },
    })
    expect(revoked.status).toBe(401)
  })

  test("pushes spend rows, aggregates them and serves the local spend page", async () => {
    expect(
      await call("/api/spend", {
        method: "POST",
        body: {
          rows: [
            {
              day: "2026-12-01",
              project: "proj_a",
              model: "coderrupee/cheap",
              owner: "ada@team",
              cost: 1.5,
              cacheSavings: 0.25,
              input: 100,
              output: 50,
              cacheRead: 20,
              cacheWrite: 5,
            },
            {
              day: "2026-12-02",
              project: "proj_a",
              model: "coderrupee/cheap",
              owner: "ada@team",
              cost: 0.5,
              cacheSavings: 0.1,
              input: 10,
              output: 5,
              cacheRead: 2,
              cacheWrite: 1,
            },
          ],
        },
      }),
    ).toEqual({ rows: 2 })

    // A later push for the same day/project/model/owner replaces that row.
    await call("/api/spend", {
      method: "POST",
      body: {
        rows: [
          {
            day: "2026-12-01",
            project: "proj_a",
            model: "coderrupee/cheap",
            owner: "ada@team",
            cost: 2,
            cacheSavings: 0.4,
            input: 120,
            output: 55,
            cacheRead: 22,
            cacheWrite: 6,
          },
        ],
      },
    })

    const total = await call("/api/spend?since=2026-12-01")
    expect(total.rows).toHaveLength(1)
    expect(total.rows[0]).toMatchObject({
      project: "proj_a",
      model: "coderrupee/cheap",
      owner: "ada@team",
      input: 130,
      output: 60,
      cache_read: 24,
      cache_write: 7,
    })
    expect(total.rows[0].cost).toBeCloseTo(2.5)
    expect(total.rows[0].cache_savings).toBeCloseTo(0.5)

    const recent = await call("/api/spend?since=2026-12-02")
    expect(recent.rows).toHaveLength(1)
    expect(recent.rows[0].cost).toBeCloseTo(0.5)

    const page = await get("/spend", null)
    expect(page.status).toBe(200)
    expect(await page.text()).toContain("Team spend")
  })

  test("publishes, lists and revokes team share inbox links", async () => {
    const link = "http://127.0.0.1:7777/share/abc"
    const published = await call("/api/share", {
      method: "POST",
      body: { url: link, title: "Session", project: "proj_a", owner: "ada@team" },
    })
    expect(published.id).toEqual(expect.any(String))

    const listed = await call("/api/share")
    expect(listed.sessions).toEqual([
      expect.objectContaining({ id: published.id, title: "Session", project: "proj_a", url: link }),
    ])

    expect(await call("/api/share/revoke", { method: "POST", body: { id: published.id } })).toEqual({ revoked: 1 })
    expect((await call("/api/share")).sessions).toEqual([])
  })

  test("creates, syncs, fetches and removes a local session share without a service token", async () => {
    const created = await post("/api/share", { sessionID: "ses_local_share" }, undefined)
    expect(created.status).toBe(200)
    const share = (await created.json()) as { id: string; url: string; secret: string }
    expect(share.url).toBe(`${url}/share/${share.id}`)

    const sync = (data: unknown[], secret = share.secret) =>
      post(`/api/share/${share.id}/sync`, { secret, data }, undefined)

    expect(
      (
        await sync([
          { type: "session", data: { id: "ses_local_share", title: "Local share" } },
          {
            type: "part",
            data: { id: "part_1", messageID: "msg_1", sessionID: "ses_local_share", type: "text", text: "Hello" },
          },
        ])
      ).status,
    ).toBe(200)
    expect(
      (
        await sync([
          {
            type: "part",
            data: {
              id: "part_1",
              messageID: "msg_1",
              sessionID: "ses_local_share",
              type: "text",
              text: "Hello updated",
            },
          },
        ])
      ).status,
    ).toBe(200)
    expect((await sync([], "wrong-secret")).status).toBe(403)

    const fetched = (await (await fetch(`${url}/api/share/${share.id}/data`)).json()) as Array<{
      type: string
      data: any
    }>
    expect(fetched).toHaveLength(2)
    expect(fetched.find((item) => item.type === "session")?.data.title).toBe("Local share")
    expect(fetched.find((item) => item.type === "part")?.data.text).toBe("Hello updated")

    const page = await fetch(`${url}/share/${share.id}`)
    expect(page.status).toBe(200)
    expect(await page.text()).toContain("Hello updated")

    const wrongDelete = await fetch(`${url}/api/share/${share.id}`, {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ secret: "wrong-secret" }),
    })
    expect(wrongDelete.status).toBe(403)
    const deleted = await fetch(`${url}/api/share/${share.id}`, {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ secret: share.secret }),
    })
    expect(deleted.status).toBe(200)
    expect(await (await fetch(`${url}/api/share/${share.id}/data`)).json()).toEqual([])
  })

  test("publishes artifacts and records crashes and audits", async () => {
    const artifact = await call("/api/artifacts", {
      method: "POST",
      body: { html: "<h1>Hi</h1>", title: "Report", owner: "ada@team" },
    })
    expect(artifact.url).toBe(`${url}/a/${artifact.id}`)
    const page = await fetch(artifact.url)
    expect(page.status).toBe(200)
    expect(await page.text()).toBe("<h1>Hi</h1>")
    expect((await call("/api/artifacts")).artifacts[0]).toMatchObject({
      id: artifact.id,
      title: "Report",
      owner: "ada@team",
    })

    const crash = await call("/api/crash", {
      method: "POST",
      body: { kind: "panic", message: "boom", platform: "win32", app_version: "2.0.0", owner: "ada@team" },
    })
    expect(crash.id).toEqual(expect.any(String))
    expect((await call("/api/crashes")).crashes[0]).toMatchObject({
      id: crash.id,
      kind: "panic",
      message: "boom",
    })

    expect(
      await call("/api/audit", {
        method: "POST",
        body: {
          rows: [
            { sessionID: "ses_1", owner: "ada@team", kind: "prompt", detail: "hi" },
            { sessionID: "ses_2", owner: "ada@team", kind: "tool", detail: "bash" },
          ],
        },
      }),
    ).toEqual({ rows: 2 })
  })
})
