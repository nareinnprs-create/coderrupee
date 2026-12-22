import { afterEach, describe, expect, test } from "bun:test"
import { Global } from "@coderrupee/core/global"
import { SessionEnvironment } from "@coderrupee/core/session/environment"
import { Context, Schema } from "effect"
import { rm, stat } from "node:fs/promises"
import path from "node:path"
import { HttpApiApp } from "../../src/server/routes/instance/httpapi/server"
import { resetDatabase } from "../fixture/db"
import { disposeAllInstances, tmpdir } from "../fixture/fixture"

const context = Context.empty() as Context.Context<unknown>

function request(route: string, directory: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers)
  headers.set("x-coderrupee-directory", directory)
  if (init.body !== undefined && !headers.has("content-type")) headers.set("content-type", "application/json")
  return HttpApiApp.webHandler().handler(new Request(`http://localhost${route}`, { ...init, headers }), context)
}

const json = async <T>(response: Response) => (await response.json()) as T

const Event = Schema.Struct({
  id: Schema.optional(Schema.String),
  type: Schema.String,
  data: Schema.optional(Schema.Unknown),
})
const decodeEvent = Schema.decodeUnknownSync(Event)

async function* eventStream(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ""
  try {
    while (true) {
      const boundary = buffer.match(/(?:\r\n|\r|\n){2}/)
      if (!boundary || boundary.index === undefined) {
        const value = await reader.read()
        if (value.done) return
        buffer += decoder.decode(value.value, { stream: true })
        continue
      }
      const record = buffer.slice(0, boundary.index)
      buffer = buffer.slice(boundary.index + boundary[0].length)
      const data = record
        .split(/\r\n|\r|\n/)
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).replace(/^ /, ""))
      if (data.length) yield decodeEvent(JSON.parse(data.join("\n")))
    }
  } finally {
    await reader.cancel().catch(() => undefined)
    reader.releaseLock()
  }
}

async function readEventType(reader: AsyncIterator<typeof Event.Type>, type: string) {
  for (let index = 0; index < 200; index++) {
    const value = await reader.next()
    if (value.done) throw new Error("event stream closed")
    if (value.value.type === type) return value.value
  }
  throw new Error(`timed out waiting for ${type}`)
}

const savedEnv = new Map<string, string | undefined>()
function setEnv(values: Record<string, string | undefined>) {
  for (const [key, value] of Object.entries(values)) {
    if (!savedEnv.has(key)) savedEnv.set(key, process.env[key])
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
}
function restoreEnv() {
  for (const [key, value] of savedEnv) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  savedEnv.clear()
}

afterEach(async () => {
  restoreEnv()
  await disposeAllInstances()
  await resetDatabase()
})

describe("deferred non-hosted parity surfaces", () => {
  test("serves local artifact CRUD, providers and view", async () => {
    await using tmp = await tmpdir({ git: true })
    const providers = await request("/api/experimental/artifacts/providers", tmp.path)
    expect(providers.status).toBe(200)
    const providerBody = await json<{ data: Array<{ id: string; default: boolean }> }>(providers)
    expect(providerBody.data).toMatchObject([{ id: "local", default: true }])

    const created = await request("/api/experimental/artifacts", tmp.path, {
      method: "POST",
      body: JSON.stringify({
        title: "Demo",
        files: { "index.html": "<h1>Hello artifact</h1>", "app.js": "console.log(1)" },
        entry: "index.html",
      }),
    })
    expect(created.status).toBe(200)
    const info = (await json<{ data: { id: string; title: string; url: string; visibility: string } }>(created)).data
    expect(info.id).toMatch(/^art_/)
    expect(info.title).toBe("Demo")
    expect(info.visibility).toBe("local")

    const listed = await request("/api/experimental/artifacts", tmp.path)
    expect(listed.status).toBe(200)
    expect((await json<{ data: Array<{ id: string }> }>(listed)).data.map((item) => item.id)).toContain(info.id)

    const content = await request(`/api/experimental/artifacts/${info.id}`, tmp.path)
    expect(content.status).toBe(200)
    const contentBody = await json<{
      data: { info: { id: string }; files: Record<string, string>; source: string }
    }>(content)
    expect(contentBody.data.info.id).toBe(info.id)
    expect(contentBody.data.files["index.html"]).toContain("Hello artifact")
    expect(contentBody.data.source).toBe("live")

    const view = await request(`/api/experimental/artifacts/${info.id}/view/index.html`, tmp.path)
    expect(view.status).toBe(200)
    expect(view.headers.get("content-type")).toContain("text/html")
    expect(await view.text()).toContain("Hello artifact")

    const updated = await request(`/api/experimental/artifacts/${info.id}`, tmp.path, {
      method: "PATCH",
      body: JSON.stringify({ title: "Updated", files: { "index.html": "<h1>Updated</h1>" }, entry: "index.html" }),
    })
    expect(updated.status).toBe(200)
    expect((await json<{ data: { title: string } }>(updated)).data.title).toBe("Updated")
    expect(await (await request(`/api/experimental/artifacts/${info.id}/view/index.html`, tmp.path)).text()).toContain(
      "Updated",
    )

    const rejected = await request("/api/experimental/artifacts", tmp.path, {
      method: "POST",
      body: JSON.stringify({ title: "Bad", files: { "../escape.txt": "nope" } }),
    })
    expect(rejected.status).toBe(400)

    const removed = await request(`/api/experimental/artifacts/${info.id}`, tmp.path, { method: "DELETE" })
    expect(removed.status).toBe(204)
    expect((await request(`/api/experimental/artifacts/${info.id}`, tmp.path)).status).toBe(404)
  }, 60_000)

  test("toggles per-file watch and emits filesystem.changed; manages credentials and secrets", async () => {
    await using tmp = await tmpdir({ git: true })
    await Bun.write(path.join(tmp.path, "watch.txt"), "one")
    const stream = await request("/api/event", tmp.path)
    const reader = eventStream(stream.body!)
    await reader.next()

    const watched = await request("/api/experimental/fs/watch", tmp.path, {
      method: "POST",
      body: JSON.stringify({ path: "watch.txt" }),
    })
    expect(watched.status).toBe(204)
    await Bun.sleep(250)
    await Bun.write(path.join(tmp.path, "watch.txt"), "two-longer")
    const changed = await readEventType(reader, "filesystem.changed")
    expect(changed.data).toMatchObject({ event: "change" })
    expect(String((changed.data as { file: string }).file).endsWith("watch.txt")).toBe(true)
    const unwatched = await request("/api/experimental/fs/watch", tmp.path, {
      method: "DELETE",
      body: JSON.stringify({ path: "watch.txt" }),
    })
    expect(unwatched.status).toBe(204)

    const created = await request("/api/credential", tmp.path, {
      method: "POST",
      body: JSON.stringify({
        integrationID: "openai",
        label: "Work",
        value: { type: "key", key: "super-secret-value" },
      }),
    })
    expect(created.status).toBe(200)
    const first = (await json<{ data: { id: string; active: boolean; value: { type: string; key: string } } }>(created))
      .data
    expect(first.active).toBe(true)
    expect(first.value).toEqual({ type: "key", key: "[redacted]" })
    expect((await readEventType(reader, "credential.updated")).type).toBe("credential.updated")
    expect((await readEventType(reader, "credential.switched")).type).toBe("credential.switched")

    const secondResponse = await request("/api/credential", tmp.path, {
      method: "POST",
      body: JSON.stringify({
        id: "cred_backup",
        integrationID: "openai",
        label: "Backup",
        value: { type: "key", key: "second-secret" },
        activate: false,
      }),
    })
    expect(secondResponse.status).toBe(200)
    const second = (await json<{ data: { id: string; active: boolean } }>(secondResponse)).data
    expect(second.id).toBe("cred_backup")
    expect(second.active).toBe(false)

    const duplicate = await request("/api/credential", tmp.path, {
      method: "POST",
      body: JSON.stringify({
        id: "cred_backup",
        integrationID: "openai",
        value: { type: "key", key: "x" },
      }),
    })
    expect(duplicate.status).toBe(409)

    const listed = await request("/api/credential", tmp.path)
    expect(listed.status).toBe(200)
    const listText = await listed.text()
    expect(listText).not.toContain("super-secret-value")
    expect(listText).not.toContain("second-secret")
    const entries = (JSON.parse(listText) as { data: Array<{ id: string; active: boolean }> }).data
    expect(entries.find((item) => item.id === second.id)?.active).toBe(false)
    expect(entries.find((item) => item.id === first.id)?.active).toBe(true)

    const activated = await request(`/api/credential/${second.id}/activate`, tmp.path, { method: "POST" })
    expect(activated.status).toBe(204)
    const afterActivate = await json<{ data: Array<{ id: string; active: boolean }> }>(
      await request("/api/credential", tmp.path),
    )
    expect(afterActivate.data.find((item) => item.id === second.id)?.active).toBe(true)
    expect(afterActivate.data.find((item) => item.id === first.id)?.active).toBe(false)

    expect((await request(`/api/credential/${first.id}`, tmp.path, { method: "DELETE" })).status).toBe(204)
    expect((await request(`/api/credential/${second.id}`, tmp.path, { method: "DELETE" })).status).toBe(204)

    const secretSet = await request("/api/experimental/secret", tmp.path, {
      method: "PUT",
      body: JSON.stringify({ name: "COLLECTION_SECRET", value: "secret", scope: "global" }),
    })
    expect(secretSet.status).toBe(200)
    const secretRemove = await request("/api/experimental/secret?name=COLLECTION_SECRET&scope=global", tmp.path, {
      method: "DELETE",
    })
    expect(secretRemove.status).toBe(204)
    const secrets = await json<Array<{ name: string }>>(await request("/api/experimental/secret", tmp.path))
    expect(secrets.some((item) => item.name === "COLLECTION_SECRET")).toBe(false)
  }, 60_000)

  test("supports experimental session aliases, environment, permission update, scratch location and vcs init", async () => {
    await using tmp = await tmpdir({ git: true })
    const created = await request("/api/session", tmp.path, {
      method: "POST",
      body: JSON.stringify({
        title: "deferred",
        location: { directory: tmp.path },
        permissions: [{ action: "read", resource: "*", effect: "ask" }],
      }),
    })
    expect(created.status).toBe(200)
    const sessionID = (await json<{ data: { id: string } }>(created)).data.id

    expect((await request(`/api/experimental/session/${sessionID}/wait`, tmp.path, { method: "POST" })).status).toBe(204)
    const exported = await request(`/api/experimental/session/${sessionID}/export`, tmp.path)
    expect(exported.status).toBe(200)
    const exportedBody = await json<{ data: { info: { id: string }; messages: unknown[] } }>(exported)
    expect(exportedBody.data.info.id).toBe(sessionID)
    const imported = await request("/api/experimental/session/import", tmp.path, {
      method: "POST",
      body: JSON.stringify({ info: exportedBody.data.info, messages: exportedBody.data.messages }),
    })
    expect(imported.status).toBe(409)

    const stats = await request("/api/experimental/session/stats", tmp.path)
    expect(stats.status).toBe(200)
    expect(typeof (await json<{ data: { sessions: number } }>(stats)).data.sessions).toBe("number")

    const environment = await request(`/api/session/${sessionID}/environment`, tmp.path, {
      method: "PUT",
      body: JSON.stringify({ variables: { MY_SESSION_VAR: "hello-env" } }),
    })
    expect(environment.status).toBe(204)
    const sessionBody = await json<{ data: { metadata?: Record<string, unknown> } }>(
      await request(`/api/session/${sessionID}`, tmp.path),
    )
    expect(JSON.stringify(sessionBody.data.metadata)).not.toContain("hello-env")
    expect(SessionEnvironment.decode(sessionBody.data.metadata)).toEqual({ MY_SESSION_VAR: "hello-env" })
    const invalidEnvironment = await request(`/api/session/${sessionID}/environment`, tmp.path, {
      method: "PUT",
      body: JSON.stringify({ variables: { "BAD NAME": "x" } }),
    })
    expect(invalidEnvironment.status).toBe(400)

    const asked = await request(`/api/session/${sessionID}/permission`, tmp.path, {
      method: "POST",
      body: JSON.stringify({ action: "read", resources: ["test.env"], save: ["test.env"] }),
    })
    expect(asked.status).toBe(200)
    const askedBody = await json<{ data: { id: string; effect: string } }>(asked)
    expect(askedBody.data.effect).toBe("ask")
    const replied = await request(
      `/api/session/${sessionID}/permission/${askedBody.data.id}/reply`,
      tmp.path,
      { method: "POST", body: JSON.stringify({ reply: "always" }) },
    )
    expect(replied.status).toBe(204)
    const savedList = await json<{ data: Array<{ id: string; action: string; resource: string }> }>(
      await request("/api/permission/saved", tmp.path),
    )
    const saved = savedList.data.find((item) => item.action === "read" && item.resource === "test.env")
    expect(saved).toBeDefined()
    const patched = await request(`/api/permission/saved/${saved!.id}`, tmp.path, {
      method: "PATCH",
      body: JSON.stringify({ action: "edit", resource: "renamed.txt" }),
    })
    expect(patched.status).toBe(200)
    expect((await json<{ data: { action: string; resource: string } }>(patched)).data).toMatchObject({
      action: "edit",
      resource: "renamed.txt",
    })
    expect((await request(`/api/permission/saved/${saved!.id}`, tmp.path, { method: "DELETE" })).status).toBe(204)

    const scratch = await request("/api/experimental/location/scratch", tmp.path, { method: "POST" })
    expect(scratch.status).toBe(200)
    const scratchBody = await json<{ directory: string }>(scratch)
    expect((await stat(scratchBody.directory)).isDirectory()).toBe(true)
    await rm(scratchBody.directory, { recursive: true, force: true })

    await using plain = await tmpdir()
    const init = await request("/api/vcs/init", plain.path, { method: "POST" })
    expect(init.status).toBe(204)
    expect((await stat(path.join(plain.path, ".git"))).isDirectory()).toBe(true)
    const unsupported = await request("/api/vcs/init?provider=svn", plain.path, { method: "POST" })
    expect(unsupported.status).toBe(400)
  }, 60_000)

  test("generates text, decisions and async video jobs through an OpenAI-compatible stub", async () => {
    await using tmp = await tmpdir({ git: true })
    let polls = 0
    let serverPort = 0
    const server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      async fetch(req): Promise<Response> {
        const url = new URL(req.url)
        if (url.pathname === "/v1/chat/completions" && req.method === "POST") {
          const body = (await req.json()) as { response_format?: { type?: string } }
          if (body.response_format?.type === "json_object") {
            return Response.json({
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      answers: [{ type: "predicate", name: "ok", probability: 0.9 }],
                    }),
                  },
                },
              ],
            })
          }
          return Response.json({ choices: [{ message: { content: "stub text" } }] })
        }
        if (url.pathname === "/v1/videos" && req.method === "POST") {
          return Response.json({ id: "prov_123", status: "queued" })
        }
        if (url.pathname === "/v1/videos/prov_123" && req.method === "GET") {
          polls++
          if (polls === 1) return Response.json({ id: "prov_123", status: "in_progress" })
          return Response.json({
            id: "prov_123",
            status: "completed",
            videos: [{ url: `http://127.0.0.1:${serverPort}/video.mp4` }],
          })
        }
        if (url.pathname === "/video.mp4") {
          return new Response(new Uint8Array([1, 2, 3, 4]), { headers: { "content-type": "video/mp4" } })
        }
        return new Response("not found", { status: 404 })
      },
    })
    serverPort = server.port ?? 0
    const previousData = Global.Path.data
    ;(Global.Path as { data: string }).data = path.join(tmp.path, "data")
    try {
      setEnv({
        CODERRUPEE_GENERATE_BASE_URL: `http://127.0.0.1:${serverPort}/v1`,
        CODERRUPEE_GENERATE_API_KEY: "test-key",
      })

      const text = await request("/api/experimental/generate/text", tmp.path, {
        method: "POST",
        body: JSON.stringify({ prompt: "hello" }),
      })
      expect(text.status).toBe(200)
      expect((await json<{ data: { text: string } }>(text)).data.text).toBe("stub text")

      const legacy = await request("/api/experimental/generate", tmp.path, {
        method: "POST",
        body: JSON.stringify({ prompt: "hello" }),
      })
      expect(legacy.status).toBe(200)
      expect((await json<{ data: { text: string } }>(legacy)).data.text).toBe("stub text")

      const decisions = await request("/api/experimental/generate/decisions", tmp.path, {
        method: "POST",
        body: JSON.stringify({
          model: { providerID: "openai", id: "gpt-4o-mini" },
          input: [{ type: "text", text: "evidence" }],
          questions: [{ type: "predicate", name: "ok", instructions: "Is it ok?" }],
        }),
      })
      expect(decisions.status).toBe(200)
      expect((await json<{ data: { answers: unknown[] } }>(decisions)).data.answers[0]).toMatchObject({
        type: "predicate",
        name: "ok",
        probability: 0.9,
      })

      const createVideo = await request("/api/experimental/generate/video", tmp.path, {
        method: "POST",
        body: JSON.stringify({ model: { providerID: "openai", id: "sora" }, prompt: "waves" }),
      })
      expect(createVideo.status).toBe(200)
      const createdVideo = (await json<{ data: { id: string; status: string } }>(createVideo)).data
      expect(createdVideo.status).toBe("running")
      expect(createdVideo.id).toMatch(/^video_[0-9a-f]{12}[0-9A-Za-z]{14}$/)

      const firstPoll = await request(`/api/experimental/generate/video/${createdVideo.id}`, tmp.path)
      expect(firstPoll.status).toBe(200)
      expect((await json<{ data: { status: string } }>(firstPoll)).data.status).toBe("running")

      const completed = await request(`/api/experimental/generate/video/${createdVideo.id}`, tmp.path)
      expect(completed.status).toBe(200)
      const completedBody = await json<{
        data: { status: string; blobs: Array<{ id: string; mime: string; bytes: number }> }
      }>(completed)
      expect(completedBody.data.status).toBe("completed")
      expect(completedBody.data.blobs).toHaveLength(1)
      expect(completedBody.data.blobs[0]!.mime).toBe("video/mp4")
      expect(completedBody.data.blobs[0]!.bytes).toBe(4)

      const blob = await request(`/api/experimental/blob/${completedBody.data.blobs[0]!.id}/content`, tmp.path)
      expect(blob.status).toBe(200)
      expect(Array.from(new Uint8Array(await blob.arrayBuffer()))).toEqual([1, 2, 3, 4])
      expect((await request(`/api/experimental/blob/${completedBody.data.blobs[0]!.id}`, tmp.path, { method: "DELETE" })).status).toBe(204)
    } finally {
      server.stop(true)
      ;(Global.Path as { data: string }).data = previousData
      restoreEnv()
    }

    setEnv({
      CODERRUPEE_GENERATE_BASE_URL: undefined,
      CODERRUPEE_GENERATE_API_KEY: undefined,
      OPENAI_BASE_URL: undefined,
      OPENAI_API_KEY: undefined,
    })
    const unsupported = await request("/api/experimental/generate/video", tmp.path, {
      method: "POST",
      body: JSON.stringify({ model: { providerID: "openai", id: "sora" }, prompt: "waves" }),
    })
    expect(unsupported.status).toBe(503)
  }, 60_000)

  test("dual-emits OpenCode session.* aliases only when enabled through config", async () => {
    await using tmp = await tmpdir({ git: true })
    const created = await request("/api/session", tmp.path, {
      method: "POST",
      body: JSON.stringify({ title: "alias", location: { directory: tmp.path } }),
    })
    expect(created.status).toBe(200)
    const sessionID = (await json<{ data: { id: string } }>(created)).data.id
    const stream = await request("/api/event", tmp.path)
    const reader = eventStream(stream.body!)
    await reader.next()

    expect(
      (await request(`/api/session/${sessionID}/agent`, tmp.path, {
        method: "POST",
        body: JSON.stringify({ agent: "general" }),
      })).status,
    ).toBe(204)
    const original = await readEventType(reader, "session.next.agent.switched")
    expect(original.data).toMatchObject({ agent: "general", sessionID })

    const previousConfigDir = Global.Path.config
    ;(Global.Path as { config: string }).config = tmp.path
    try {
      const enabled = await request("/api/experimental/config", tmp.path, {
        method: "PATCH",
        body: JSON.stringify({ experimental: { opencode_event_aliases: true } }),
      })
      expect(enabled.status).toBe(204)
      expect(
        (await request(`/api/session/${sessionID}/agent`, tmp.path, {
          method: "POST",
          body: JSON.stringify({ agent: "build" }),
        })).status,
      ).toBe(204)
      expect((await readEventType(reader, "session.next.agent.switched")).type).toBe("session.next.agent.switched")
      const alias = await readEventType(reader, "session.agent.selected")
      expect(alias.data).toMatchObject({ agent: "build", sessionID })
      const disabled = await request("/api/experimental/config", tmp.path, {
        method: "PATCH",
        body: JSON.stringify({ experimental: { opencode_event_aliases: false } }),
      })
      expect(disabled.status).toBe(204)
    } finally {
      ;(Global.Path as { config: string }).config = previousConfigDir
    }
  }, 60_000)

  test("gates MCP App routes behind the mcp_apps flag", async () => {
    await using tmp = await tmpdir({ git: true })
    const disabled = await request("/api/experimental/mcp/demo/app/call", tmp.path, {
      method: "POST",
      body: JSON.stringify({ sessionID: "ses_demo", name: "tool" }),
    })
    expect(disabled.status).toBe(403)
    const disabledResource = await request("/api/experimental/mcp/demo/app/resource", tmp.path, {
      method: "POST",
      body: JSON.stringify({ sessionID: "ses_demo", uri: "ui://demo" }),
    })
    expect(disabledResource.status).toBe(403)

    setEnv({ CODERRUPEE_ENABLE_MCP_APPS: "1" })
    const enabled = await request("/api/experimental/mcp/demo/app/call", tmp.path, {
      method: "POST",
      body: JSON.stringify({ sessionID: "ses_demo", name: "tool" }),
    })
    expect(enabled.status).toBe(400)
  }, 60_000)
})
