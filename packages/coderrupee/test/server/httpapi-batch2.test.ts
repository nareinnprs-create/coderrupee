import { afterEach, describe, expect, test } from "bun:test"
import { Global } from "@coderrupee/core/global"
import { Context, Schema } from "effect"
import { HttpApiApp } from "../../src/server/routes/instance/httpapi/server"
import { resetDatabase } from "../fixture/db"
import { disposeAllInstances, tmpdir } from "../fixture/fixture"

const context = Context.empty() as Context.Context<unknown>

function request(route: string, directory: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers)
  headers.set("x-coderrupee-directory", directory)
  if (init.body !== undefined && !headers.has("content-type")) headers.set("content-type", "application/json")
  return HttpApiApp.webHandler().handler(
    new Request(`http://localhost${route}`, {
      ...init,
      headers,
    }),
    context,
  )
}

const json = async <T>(response: Response) => (await response.json()) as T

afterEach(async () => {
  await disposeAllInstances()
  await resetDatabase()
})

describe("backend batch 2 HttpApi", () => {
  test("manages automations with prompt default, pause/resume/run, and shell/code policy gates", async () => {
    await using tmp = await tmpdir({ git: true, config: { formatter: false, lsp: false, experimental: { schedules: true } } })
    const created = await request("/api/session", tmp.path, {
      method: "POST",
      body: JSON.stringify({ title: "automation" }),
    })
    expect(created.status).toBe(200)
    const sessionID = (await json<{ data: { id: string } }>(created)).data.id

    const create = await request("/api/automation", tmp.path, {
      method: "POST",
      body: JSON.stringify({
        sessionID,
        name: "morning",
        trigger: { type: "cron", cron: "0 9 * * *" },
        action: { type: "prompt", prompt: "Check CI" },
      }),
    })
    if (create.status !== 200) console.error("automation create failed", create.status, await create.clone().text())
    expect(create.status).toBe(200)
    const automation = await json<{ id: string; status: string; trigger: { type: string }; running: boolean }>(create)
    expect(automation.status).toBe("active")
    expect(automation.trigger.type).toBe("cron")
    expect(automation.running).toBe(false)

    const listed = await request(`/api/automation?sessionID=${sessionID}`, tmp.path)
    expect(listed.status).toBe(200)
    expect((await json<Array<{ id: string }>>(listed)).map((item) => item.id)).toEqual([automation.id])

    const paused = await request(`/api/automation/${automation.id}/pause`, tmp.path, { method: "POST" })
    expect(paused.status).toBe(200)
    expect((await json<{ status: string }>(paused)).status).toBe("paused")
    const resumed = await request(`/api/automation/${automation.id}/resume`, tmp.path, { method: "POST" })
    expect(resumed.status).toBe(200)
    expect((await json<{ status: string }>(resumed)).status).toBe("active")

    const deniedShell = await request("/api/automation", tmp.path, {
      method: "POST",
      body: JSON.stringify({
        trigger: { type: "every", every: "5 minutes" },
        action: { type: "shell", command: "echo nope" },
      }),
    })
    expect(deniedShell.status).toBe(400)
    const deniedCode = await request("/api/automation", tmp.path, {
      method: "POST",
      body: JSON.stringify({
        trigger: { type: "event", server: "mcp", event: "ping" },
        action: { type: "code", code: "return 1" },
      }),
    })
    expect(deniedCode.status).toBe(400)

    const previous = process.env.CODERRUPEE_AUTOMATION_SHELL
    process.env.CODERRUPEE_AUTOMATION_SHELL = "1"
    try {
      const shell = await request("/api/automation", tmp.path, {
        method: "POST",
        body: JSON.stringify({
          name: "shell-job",
          trigger: { type: "every", every: "5 minutes" },
          action: { type: "shell", command: "echo automation-shell-ok" },
        }),
      })
      expect(shell.status).toBe(200)
      const shellBody = await json<{ id: string }>(shell)
      const ran = await request(`/api/automation/${shellBody.id}/run`, tmp.path, { method: "POST" })
      expect(ran.status).toBe(200)
      const ranBody = await json<{ lastOutcome: string; runCount: number; lastOutput?: string; audit?: unknown[] }>(ran)
      expect(ranBody.runCount).toBe(1)
      expect(ranBody.lastOutcome).toBe("fired")
      expect(ranBody.lastOutput ?? "").toContain("automation-shell-ok")
      expect(ranBody.audit?.length).toBe(1)
    } finally {
      if (previous === undefined) delete process.env.CODERRUPEE_AUTOMATION_SHELL
      else process.env.CODERRUPEE_AUTOMATION_SHELL = previous
    }

    const removed = await request(`/api/automation/${automation.id}`, tmp.path, { method: "DELETE" })
    expect(removed.status).toBe(204)
    const missing = await request(`/api/automation/${automation.id}`, tmp.path)
    expect(missing.status).toBe(404)
  }, 60_000)

  test("supports prompt automations targeting an existing session or a new subagent session", async () => {
    await using tmp = await tmpdir({ git: true, config: { formatter: false, lsp: false, experimental: { schedules: true } } })
    const created = await request("/api/session", tmp.path, {
      method: "POST",
      body: JSON.stringify({ title: "target" }),
    })
    const targetID = (await json<{ data: { id: string } }>(created)).data.id

    const bySession = await request("/api/experimental/automation", tmp.path, {
      method: "POST",
      body: JSON.stringify({
        name: "alias-session",
        trigger: { type: "every", every: "5 minutes" },
        action: { type: "prompt", prompt: "wake", session: targetID, agent: "plan" },
      }),
    })
    expect(bySession.status).toBe(200)
    const sessionAutomation = await json<{
      id: string
      sessionID?: string
      action: { type: string; prompt?: string; agent?: string; session?: string }
    }>(bySession)
    expect(sessionAutomation.sessionID).toBe(targetID)
    expect(sessionAutomation.action).toMatchObject({ type: "prompt", prompt: "wake", agent: "plan", session: targetID })

    const listed = await request("/api/experimental/automation", tmp.path)
    expect(listed.status).toBe(200)
    expect((await json<Array<{ id: string }>>(listed)).some((item) => item.id === sessionAutomation.id)).toBe(true)

    const newSession = await request("/api/automation", tmp.path, {
      method: "POST",
      body: JSON.stringify({
        name: "subagent-run",
        trigger: { type: "every", every: "5 minutes" },
        action: { type: "prompt", prompt: "do work", agent: "automation-test-agent" },
      }),
    })
    expect(newSession.status).toBe(200)
    const newSessionBody = await json<{ id: string; sessionID?: string; action: { agent?: string } }>(newSession)
    expect(newSessionBody.sessionID).toBeUndefined()
    expect(newSessionBody.action.agent).toBe("automation-test-agent")

    const ran = await request(`/api/automation/${newSessionBody.id}/run`, tmp.path, { method: "POST" })
    expect(ran.status).toBe(200)
    const ranBody = await json<{ lastOutput?: string; runCount: number }>(ran)
    expect(ranBody.runCount).toBe(1)

    const sessions = await request("/api/session?limit=20", tmp.path)
    expect(sessions.status).toBe(200)
    const all = (await json<{ data: Array<{ id: string; title: string; agent?: string }> }>(sessions)).data
    const createdSession = all.find((item) => item.title.startsWith("Automation: subagent-run"))
    expect(createdSession).toBeDefined()
    expect(createdSession?.agent).toBe("automation-test-agent")
    expect(ranBody.lastOutput ?? "").toContain(createdSession!.id)
  }, 60_000)

  test("stores env secrets write-only over the API", async () => {
    await using tmp = await tmpdir({ git: true })
    const set = await request("/api/secret", tmp.path, {
      method: "PUT",
      body: JSON.stringify({ name: "CR_HTTP_SECRET", value: "http-secret-value" }),
    })
    expect(set.status).toBe(200)
    const meta = await json<{ id: string; masked: string; name: string }>(set)
    expect(meta.name).toBe("CR_HTTP_SECRET")
    expect(JSON.stringify(meta)).not.toContain("http-secret-value")

    const list = await request("/api/secret", tmp.path)
    expect(list.status).toBe(200)
    const listed = await json<Array<{ id: string; masked: string }>>(list)
    expect(listed.map((item) => item.id)).toContain(meta.id)
    expect(JSON.stringify(listed)).not.toContain("http-secret-value")

    const got = await request(`/api/secret/${meta.id}`, tmp.path)
    expect(got.status).toBe(200)
    expect(JSON.stringify(await json(got))).not.toContain("http-secret-value")

    const removed = await request(`/api/secret/${meta.id}`, tmp.path, { method: "DELETE" })
    expect(removed.status).toBe(204)
    const missing = await request(`/api/secret/${meta.id}`, tmp.path)
    expect(missing.status).toBe(404)

    const missingProject = await request("/api/secret", tmp.path, {
      method: "PUT",
      body: JSON.stringify({ name: "CR_PROJECT_ONLY", value: "v", scope: "project" }),
    })
    expect(missingProject.status).toBe(400)
    const project = await request("/api/experimental/secret", tmp.path, {
      method: "PUT",
      body: JSON.stringify({ name: "CR_PROJECT_ONLY", value: "v", scope: "project", projectID: "proj_http" }),
    })
    expect(project.status).toBe(200)
    const projectMeta = await json<{ id: string; projectID?: string; scope: string }>(project)
    expect(projectMeta.projectID).toBe("proj_http")
    expect(projectMeta.scope).toBe("project")

    const projectList = await request("/api/experimental/secret?scope=project&projectID=proj_http&directory=/tmp/x", tmp.path)
    expect(projectList.status).toBe(200)
    expect((await json<Array<{ name: string; projectID?: string }>>(projectList)).map((item) => item.name)).toContain(
      "CR_PROJECT_ONLY",
    )
    const globalList = await request("/api/secret?scope=global", tmp.path)
    expect((await json<Array<{ name: string }>>(globalList)).some((item) => item.name === "CR_PROJECT_ONLY")).toBe(false)
    const mergedList = await request("/api/secret?projectID=proj_http", tmp.path)
    expect((await json<Array<{ name: string }>>(mergedList)).some((item) => item.name === "CR_PROJECT_ONLY")).toBe(true)
    await request(`/api/secret/${projectMeta.id}`, tmp.path, { method: "DELETE" })
  }, 60_000)

  test("manages local push devices, session bells and settings", async () => {
    await using tmp = await tmpdir({ git: true })
    const registered = await request("/api/experimental/push/device", tmp.path, {
      method: "POST",
      body: JSON.stringify({ platform: "android", token: "tok", name: "phone" }),
    })
    expect(registered.status).toBe(200)
    const device = await json<{ id: string; platform: string }>(registered)
    expect(device.platform).toBe("android")
    const desktop = await request("/api/experimental/push/device", tmp.path, {
      method: "POST",
      body: JSON.stringify({ platform: "desktop", name: "workstation" }),
    })
    expect(desktop.status).toBe(200)
    expect((await json<{ platform: string }>(desktop)).platform).toBe("desktop")

    const state = await request("/api/experimental/push", tmp.path)
    expect(state.status).toBe(200)
    const stateBody = await json<{
      devices: Array<{ platform: string }>
      sessions: unknown[]
      settings: { paused: boolean }
    }>(state)
    expect(Object.keys(stateBody).sort()).toEqual(["devices", "sessions", "settings"])
    expect(stateBody.devices).toHaveLength(2)
    expect(stateBody.devices.map((item) => item.platform)).toEqual(["android", "desktop"])
    expect(stateBody.sessions).toEqual([])
    expect(stateBody.settings).toEqual({ paused: false })

    const sessionBell = await request("/api/experimental/push/session/ses_push_http", tmp.path, {
      method: "PUT",
      body: JSON.stringify({ level: "attention" }),
    })
    expect(sessionBell.status).toBe(200)
    expect((await json<{ level: string }>(sessionBell)).level).toBe("attention")

    const deviceBell = await request(`/api/experimental/push/device/${device.id}/session/ses_push_http`, tmp.path, {
      method: "PUT",
      body: JSON.stringify({ level: "none" }),
    })
    expect(deviceBell.status).toBe(200)
    const removedBell = await request(`/api/experimental/push/device/${device.id}/session/ses_push_http`, tmp.path, {
      method: "DELETE",
    })
    expect(removedBell.status).toBe(204)

    const settings = await request("/api/experimental/push/settings", tmp.path, {
      method: "PUT",
      body: JSON.stringify({ paused: true }),
    })
    expect(settings.status).toBe(200)
    expect((await json<{ paused: boolean }>(settings)).paused).toBe(true)

    const updated = await request(`/api/experimental/push/device/${device.id}`, tmp.path, {
      method: "PATCH",
      body: JSON.stringify({ name: "renamed" }),
    })
    expect(updated.status).toBe(200)
    expect((await json<{ name: string }>(updated)).name).toBe("renamed")

    const removed = await request(`/api/experimental/push/device/${device.id}`, tmp.path, { method: "DELETE" })
    expect(removed.status).toBe(204)
    const missing = await request(`/api/experimental/push/device/${device.id}`, tmp.path, {
      method: "PATCH",
      body: JSON.stringify({ name: "x" }),
    })
    expect(missing.status).toBe(404)
    const afterRemoved = await request("/api/experimental/push", tmp.path)
    expect((await json<{ devices: Array<{ platform: string }> }>(afterRemoved)).devices.map((item) => item.platform)).toEqual([
      "desktop",
    ])
  }, 60_000)

  test("serves blob CRUD, session instruction entries, context endpoints, config patch and flags", async () => {
    await using tmp = await tmpdir({ git: true })
    const payload = Buffer.from("blob-content").toString("base64")
    const created = await request("/api/experimental/blob", tmp.path, {
      method: "POST",
      body: JSON.stringify({ mime: "text/plain", data: payload, name: "note.txt" }),
    })
    expect(created.status).toBe(200)
    const blob = (await json<{ data: { id: string; bytes: number; mime: string } }>(created)).data
    expect(blob.bytes).toBe(12)

    const listed = await request("/api/experimental/blob", tmp.path)
    expect((await json<{ data: Array<{ id: string }> }>(listed)).data.map((item) => item.id)).toEqual([blob.id])

    const content = await request(`/api/experimental/blob/${blob.id}/content`, tmp.path)
    expect(content.status).toBe(200)
    expect(await content.text()).toBe("blob-content")

    const updated = await request(`/api/experimental/blob/${blob.id}`, tmp.path, {
      method: "PATCH",
      body: JSON.stringify({ mime: "text/markdown", name: "note.md" }),
    })
    expect(updated.status).toBe(200)
    expect((await json<{ data: { mime: string } }>(updated)).data.mime).toBe("text/markdown")

    const removed = await request(`/api/experimental/blob/${blob.id}`, tmp.path, { method: "DELETE" })
    expect(removed.status).toBe(204)
    expect((await request(`/api/experimental/blob/${blob.id}`, tmp.path)).status).toBe(404)

    const sessionCreated = await request("/api/session", tmp.path, {
      method: "POST",
      body: JSON.stringify({ title: "extras" }),
    })
    const sessionID = (await json<{ data: { id: string } }>(sessionCreated)).data.id

    const putEntry = await request(`/api/experimental/session/${sessionID}/instructions/entries/team-style`, tmp.path, {
      method: "PUT",
      body: JSON.stringify({ value: { tone: "concise" } }),
    })
    expect(putEntry.status).toBe(200)
    expect((await json<{ data: { key: string; value: { tone: string } } }>(putEntry)).data).toEqual({
      key: "team-style",
      value: { tone: "concise" },
    })
    const entries = await request(`/api/experimental/session/${sessionID}/instructions/entries`, tmp.path)
    expect(entries.status).toBe(200)
    expect((await json<{ data: Array<{ key: string }> }>(entries)).data.map((item) => item.key)).toEqual(["team-style"])
    const removedEntry = await request(
      `/api/experimental/session/${sessionID}/instructions/entries/team-style`,
      tmp.path,
      { method: "DELETE" },
    )
    expect(removedEntry.status).toBe(204)
    const entriesAfter = await request(`/api/experimental/session/${sessionID}/instructions/entries`, tmp.path)
    expect((await json<{ data: unknown[] }>(entriesAfter)).data).toEqual([])

    const usage = await request(`/api/experimental/session/${sessionID}/context/usage`, tmp.path)
    expect(usage.status).toBe(200)
    const usageData = (await json<{ data: { messages: number; tokens: unknown; cost: number; parts?: unknown } }>(usage)).data
    expect(usageData.messages).toBe(0)
    expect(usageData).toMatchObject({
      sessionID,
      prompt: expect.objectContaining({ source: "estimated" }),
      window: expect.objectContaining({ lastOutput: 0, lastReasoning: 0 }),
      cache: expect.objectContaining({ misses: 0 }),
    })
    const raw = await request(`/api/experimental/session/${sessionID}/context/raw`, tmp.path)
    expect(raw.status).toBe(200)
    const rawData = (await json<{ data: { parts: unknown[]; messages?: unknown[] } }>(raw)).data
    expect(rawData.parts).toEqual([])
    expect(rawData.messages).toEqual([])

    const flag = await request("/api/experimental/flag", tmp.path)
    expect(flag.status).toBe(200)
    const flagBody = await json<{ data: Record<string, boolean> }>(flag)
    expect(typeof flagBody.data).toBe("object")

    // The config PATCH writes to Global.Path.config; point it at the temp dir so the
    // write does not leak into later test files sharing the test global config.
    const previousConfigDir = Global.Path.config
    ;(Global.Path as { config: string }).config = tmp.path
    try {
      const patched = await request("/api/experimental/config", tmp.path, {
        method: "PATCH",
        body: JSON.stringify({ automations: true }),
      })
      expect(patched.status).toBe(204)
    } finally {
      ;(Global.Path as { config: string }).config = previousConfigDir
    }

    const locations = await request("/api/debug/location", tmp.path)
    expect(locations.status).toBe(200)
    expect(Array.isArray(await json(locations))).toBe(true)
  }, 60_000)

  test("returns clear unsupported errors for generate video and supports stub generation endpoints", async () => {
    await using tmp = await tmpdir({ git: true })
    const unsupported = await request("/api/experimental/generate/video", tmp.path, {
      method: "POST",
      body: JSON.stringify({
        model: { providerID: "openai", id: "sora" },
        prompt: "a cat",
      }),
    })
    expect(unsupported.status).toBe(503)

    const server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      async fetch(req) {
        const url = new URL(req.url)
        if (url.pathname === "/v1/audio/transcriptions") {
          return Response.json({ text: "hello transcript", language: "en" })
        }
        if (url.pathname === "/v1/audio/speech") {
          return new Response(new Uint8Array([1, 2, 3]), { headers: { "content-type": "audio/mpeg" } })
        }
        if (url.pathname === "/v1/images/generations") {
          return Response.json({ data: [{ b64_json: Buffer.from("img").toString("base64") }] })
        }
        return new Response("not found", { status: 404 })
      },
    })
    const previousBase = process.env.CODERRUPEE_GENERATE_BASE_URL
    process.env.CODERRUPEE_GENERATE_BASE_URL = `http://127.0.0.1:${server.port}/v1`
    try {
      const transcription = await request("/api/experimental/generate/transcription", tmp.path, {
        method: "POST",
        body: JSON.stringify({ audio: { data: Buffer.from("audio").toString("base64"), mime: "audio/wav" } }),
      })
      expect(transcription.status).toBe(200)
      expect((await json<{ text: string }>(transcription)).text).toBe("hello transcript")

      const speech = await request("/api/experimental/generate/speech", tmp.path, {
        method: "POST",
        body: JSON.stringify({ text: "hello" }),
      })
      expect(speech.status).toBe(200)
      expect((await json<{ audio: { data: string; mime: string } }>(speech)).audio.mime).toBe("audio/mp3")

      const image = await request("/api/experimental/generate/image", tmp.path, {
        method: "POST",
        body: JSON.stringify({ model: { providerID: "openai", id: "gpt-image-1" }, prompt: "a cat" }),
      })
      expect(image.status).toBe(200)
      const images = (await json<{ images: Array<{ type: string; data: string; mime: string }> }>(image)).images
      expect(images).toHaveLength(1)
      expect(images[0]!.type).toBe("image")
    } finally {
      if (previousBase === undefined) delete process.env.CODERRUPEE_GENERATE_BASE_URL
      else process.env.CODERRUPEE_GENERATE_BASE_URL = previousBase
      server.stop(true)
    }
  }, 60_000)
})
