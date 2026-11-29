import { afterEach, describe, expect, test } from "bun:test"
import { Server } from "../../src/server/server"
import { resetDatabase } from "../fixture/db"
import { disposeAllInstances, tmpdir } from "../fixture/fixture"

afterEach(async () => {
  await disposeAllInstances()
  await resetDatabase()
})

const headers = (directory: string) => ({
  "content-type": "application/json",
  "x-coderrupee-directory": directory,
})

async function createSession(app: ReturnType<typeof Server.Default>["app"], directory: string) {
  const response = await app.request("/session", {
    method: "POST",
    headers: headers(directory),
    body: JSON.stringify({ title: "schedule test" }),
  })
  expect(response.status).toBe(200)
  return ((await response.json()) as { id: string }).id
}

describe("schedule HttpApi", () => {
  test("creates, lists, pauses, resumes and deletes a schedule", async () => {
    await using tmp = await tmpdir({ config: { formatter: false, lsp: false, experimental: { schedules: true } } })
    const app = Server.Default().app
    const sessionID = await createSession(app, tmp.path)

    const created = await app.request("/schedule", {
      method: "POST",
      headers: headers(tmp.path),
      body: JSON.stringify({
        sessionID,
        name: "hourly ping",
        when: { every: "1 hour" },
        prompt: "Check CI",
      }),
    })
    expect(created.status).toBe(200)
    const createdBody = (await created.json()) as { id: string; status: string; action: { prompt: string } }
    expect(createdBody.status).toBe("active")
    expect(createdBody.action.prompt).toBe("Check CI")
    const id = createdBody.id

    const listed = await app.request(`/schedule?sessionID=${sessionID}`, { headers: headers(tmp.path) })
    expect(listed.status).toBe(200)
    const listedBody = (await listed.json()) as Array<{ id: string }>
    expect(listedBody.map((item) => item.id)).toEqual([id])

    const paused = await app.request(`/schedule/${id}/pause`, {
      method: "POST",
      headers: headers(tmp.path),
    })
    expect(paused.status).toBe(200)
    expect(((await paused.json()) as { status: string }).status).toBe("paused")

    const resumed = await app.request(`/schedule/${id}/resume`, {
      method: "POST",
      headers: headers(tmp.path),
    })
    expect(resumed.status).toBe(200)
    expect(((await resumed.json()) as { status: string }).status).toBe("active")

    const removed = await app.request(`/schedule/${id}`, { method: "DELETE", headers: headers(tmp.path) })
    expect(removed.status).toBe(200)

    const missing = await app.request(`/schedule/${id}/pause`, { method: "POST", headers: headers(tmp.path) })
    expect(missing.status).toBe(404)
  })

  test("rejects a schedule when experimental.schedules is off", async () => {
    await using tmp = await tmpdir({ config: { formatter: false, lsp: false } })
    const app = Server.Default().app
    const sessionID = await createSession(app, tmp.path)

    const response = await app.request("/schedule", {
      method: "POST",
      headers: headers(tmp.path),
      body: JSON.stringify({ sessionID, when: { in: "10 minutes" }, prompt: "Check CI" }),
    })
    expect(response.status).toBe(400)
  })

  test("rejects a when without exactly one kind", async () => {
    await using tmp = await tmpdir({ config: { formatter: false, lsp: false, experimental: { schedules: true } } })
    const app = Server.Default().app
    const sessionID = await createSession(app, tmp.path)

    const response = await app.request("/schedule", {
      method: "POST",
      headers: headers(tmp.path),
      body: JSON.stringify({ sessionID, when: {}, prompt: "Check CI" }),
    })
    expect(response.status).toBe(400)
  })
})
