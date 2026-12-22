import { afterEach, describe, expect, test } from "bun:test"
import { Context, Schema } from "effect"
import { createServer } from "node:http"
import path from "node:path"
import { HttpApiApp } from "../../src/server/routes/instance/httpapi/server"
import { resetDatabase } from "../fixture/db"
import { disposeAllInstances, tmpdir } from "../fixture/fixture"

const context = Context.empty() as Context.Context<unknown>

function request(route: string, directory: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers)
  headers.set("x-coderrupee-directory", directory)
  return HttpApiApp.webHandler().handler(
    new Request(`http://localhost${route}`, {
      ...init,
      headers,
    }),
    context,
  )
}

const json = async <T>(response: Response) => (await response.json()) as T

const Event = Schema.Struct({
  id: Schema.optional(Schema.String),
  type: Schema.String,
  data: Schema.optional(Schema.Unknown),
  aggregateID: Schema.optional(Schema.String),
  seq: Schema.optional(Schema.Number),
})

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
      if (data.length) yield Schema.decodeUnknownSync(Event)(JSON.parse(data.join("\n")))
    }
  } finally {
    try {
      await reader.cancel()
    } finally {
      reader.releaseLock()
    }
  }
}

async function readEventType(reader: AsyncIterator<typeof Event.Type>, type: string) {
  for (let index = 0; index < 100; index++) {
    const value = await reader.next()
    if (value.done) throw new Error("event stream closed")
    if (value.value.type === type) return value.value
  }
  throw new Error(`timed out waiting for ${type}`)
}

afterEach(async () => {
  await disposeAllInstances()
  await resetDatabase()
})

describe("backend parity HttpApi", () => {
  test("serves plugin inventory, gui errors, check and update, and emits plugin.updated", async () => {
    await using tmp = await tmpdir({ git: true })
    const listed = await request("/api/plugin", tmp.path)
    if (listed.status !== 200) throw new Error(`plugin list ${listed.status}: ${await listed.text()}`)
    const body = await json<{ data: Array<{ id?: string; source: { type: string } }> }>(listed)
    expect(body.data.length).toBeGreaterThan(0)
    expect(body.data.every((item) => item.source.type === "builtin")).toBe(true)

    const external = await request("/api/plugin?builtin=false", tmp.path)
    expect(external.status).toBe(200)
    expect((await json<{ data: unknown[] }>(external)).data).toEqual([])

    const checked = await request("/api/plugin/check", tmp.path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    })
    expect(checked.status).toBe(200)
    expect(Array.isArray((await json<{ data: unknown[] }>(checked)).data)).toBe(true)

    const updated = await request("/api/plugin/update", tmp.path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ targets: [] }),
    })
    expect(updated.status).toBe(204)

    const missingGui = await request("/api/plugin/gui?id=missing-plugin", tmp.path)
    expect(missingGui.status).toBe(400)

    await using subscriber = await tmpdir({ git: true })
    const stream = await request("/api/event", subscriber.path)
    const reader = eventStream(stream.body!)
    const connected = await reader.next()
    expect(connected.done).toBe(false)
    const triggering = await request("/api/plugin", subscriber.path)
    expect(triggering.status).toBe(200)
    expect((await readEventType(reader, "plugin.updated")).type).toBe("plugin.updated")
  }, 60_000)

  test("reloads location after plugin inventory was loaded", async () => {
    await using tmp = await tmpdir({ git: true })
    const listed = await request("/api/plugin", tmp.path)
    expect(listed.status).toBe(200)
    const reloaded = await request("/api/location/reload", tmp.path, { method: "POST" })
    expect(reloaded.status).toBe(200)
    expect(await json<Record<string, unknown>>(reloaded)).toEqual({})
    const location = await request("/api/location", tmp.path)
    expect(location.status).toBe(200)
    expect((await json<{ directory: string }>(location)).directory).toBe(tmp.path)
    const again = await request("/api/plugin", tmp.path)
    expect(again.status).toBe(200)
  }, 60_000)

  test("manages MCP servers and publishes MCP status/resource events", async () => {
    await using tmp = await tmpdir({
      git: true,
      config: {
        mcp: {
          demo: { type: "local", command: ["echo", "demo"], enabled: false },
        },
      },
    })
    const stream = await request("/api/event", tmp.path)
    const reader = eventStream(stream.body!)
    await reader.next()

    const added = await request("/api/experimental/mcp/added", tmp.path, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        config: { type: "local", command: ["echo", "added"], disabled: true },
      }),
    })
    expect(added.status).toBe(204)
    const listed = await request("/api/mcp", tmp.path)
    expect(listed.status).toBe(200)
    const servers = (await json<{ data: Array<{ name: string; status: { status: string } }> }>(listed)).data
    expect(servers.find((item) => item.name === "added")?.status.status).toBe("disabled")

    expect((await readEventType(reader, "mcp.status.changed")).type).toBe("mcp.status.changed")
    expect((await readEventType(reader, "experimental.mcp.event")).type).toBe("experimental.mcp.event")

    const connect = await request("/api/experimental/mcp/demo/connect", tmp.path, { method: "POST" })
    expect(connect.status).toBe(204)
    const disconnect = await request("/api/experimental/mcp/demo/disconnect", tmp.path, { method: "POST" })
    expect(disconnect.status).toBe(204)
    const remove = await request("/api/experimental/mcp/added", tmp.path, { method: "DELETE" })
    expect(remove.status).toBe(204)
    const afterRemove = await request("/api/mcp", tmp.path)
    expect(
      (await json<{ data: Array<{ name: string }> }>(afterRemove)).data.some((item) => item.name === "added"),
    ).toBe(false)

    const missing = await request("/api/mcp/resource/read?uri=ui://missing", tmp.path)
    expect(missing.status).toBe(400)
  }, 60_000)

  test("serves VCS base/branches/diff, safe fs.write, and websearch providers", async () => {
    await using tmp = await tmpdir({ git: true })
    await Bun.write(path.join(tmp.path, "changed.txt"), "hello\n")

    const base = await request("/api/vcs/base", tmp.path)
    expect(base.status).toBe(200)
    const baseBody = await json<{ data: { name: string; ref: string; source: string } | null }>(base)
    expect(baseBody.data).toMatchObject({ source: "default" })

    const branches = await request("/api/vcs/branch", tmp.path)
    expect(branches.status).toBe(200)
    const branchList = (await json<{ data: string[] }>(branches)).data
    expect(branchList.length).toBeGreaterThan(0)

    const diff = await request("/api/vcs/diff?mode=working", tmp.path)
    expect(diff.status).toBe(200)
    const files = (await json<{ data: Array<{ file?: string }> }>(diff)).data
    expect(files.some((item) => item.file === "changed.txt")).toBe(true)

    const write = await request("/api/fs/write", tmp.path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ path: "nested/new.txt", content: "written" }),
    })
    expect(write.status).toBe(200)
    expect(await Bun.file(path.join(tmp.path, "nested", "new.txt")).text()).toBe("written")

    const escape = await request("/api/fs/write", tmp.path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ path: "../escape.txt", content: "nope" }),
    })
    expect(escape.status).toBeGreaterThanOrEqual(400)

    const absolute = path.join(tmp.path, "absolute.txt")
    const experimentalWrite = await request(
      `/api/experimental/fs/write?path=${encodeURIComponent(absolute)}`,
      tmp.path,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content: "absolute" }),
      },
    )
    expect(experimentalWrite.status).toBe(200)
    expect(await Bun.file(absolute).text()).toBe("absolute")

    const outside = path.join(path.parse(tmp.path).root, "coderrupee-parity-escape.txt")
    const rejected = await request(
      `/api/experimental/fs/write?path=${encodeURIComponent(outside)}`,
      tmp.path,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content: "nope" }),
      },
    )
    expect(rejected.status).toBe(400)

    const providers = await request("/api/websearch/provider", tmp.path)
    expect(providers.status).toBe(200)
    expect((await json<{ data: Array<{ id: string }> }>(providers)).data.map((item) => item.id)).toEqual([
      "exa",
      "firecrawl",
      "parallel",
      "perplexity",
      "tavily",
      "tinyfish",
    ])
    const invalidProvider = await request("/api/websearch", tmp.path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: "x", providerID: "missing" }),
    })
    expect(invalidProvider.status).toBe(400)
  }, 60_000)

  test("streams session durable log with log.synced and lists session assets", async () => {
    await using tmp = await tmpdir({ git: true })
    const created = await request("/api/session", tmp.path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "parity log" }),
    })
    expect(created.status).toBe(200)
    const session = (await json<{ data: { id: string } }>(created)).data

    const log = await request(`/api/session/${session.id}/log?follow=false`, tmp.path)
    expect(log.status).toBe(200)
    const reader = eventStream(log.body!)
    let synced = false
    for (let index = 0; index < 20; index++) {
      const next = await reader.next()
      if (next.done) break
      if (next.value.type === "log.synced") {
        expect(next.value).toMatchObject({ type: "log.synced", aggregateID: session.id })
        synced = true
        break
      }
    }
    expect(synced).toBe(true)

    const payload = Buffer.from("fake-image-bytes").toString("base64")
    const prompt = await request(`/api/session/${session.id}/prompt`, tmp.path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        resume: false,
        prompt: {
          text: "attach a file",
          files: [{ uri: `data:image/png;base64,${payload}`, mime: "image/png", name: "pic.png" }],
        },
      }),
    })
    expect(prompt.status).toBe(200)

    const assets = await request(`/api/experimental/session/${session.id}/asset`, tmp.path)
    expect(assets.status).toBe(200)
    const listed = (await json<{ data: Array<{ hash: string; uri: string; mime: string; bytes: number; name?: string }> }>(
      assets,
    )).data
    expect(listed).toHaveLength(1)
    expect(listed[0]).toMatchObject({ uri: expect.stringMatching(/^media:/), mime: "image/png", name: "pic.png" })
    expect(listed[0]!.bytes).toBeGreaterThan(0)

    const filtered = await request(`/api/experimental/session/${session.id}/asset?type=image`, tmp.path)
    expect((await json<{ data: unknown[] }>(filtered)).data).toHaveLength(1)
    const none = await request(`/api/experimental/session/${session.id}/asset?type=video`, tmp.path)
    expect((await json<{ data: unknown[] }>(none)).data).toEqual([])

    const events = await request("/api/event", tmp.path)
    const eventReader = eventStream(events.body!)
    await eventReader.next()
    const run = await request(`/api/session/${session.id}/prompt`, tmp.path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt: { text: "trigger execution" } }),
    })
    expect(run.status).toBe(200)
    expect((await readEventType(eventReader, "session.execution.started")).type).toBe("session.execution.started")
    expect((await readEventType(eventReader, "session.execution.failed")).type).toBe("session.execution.failed")
  }, 60_000)

  test("connects well-known integration and reports migration status", async () => {
    await using tmp = await tmpdir({ git: true })
    const marker = path.join(tmp.path, "wellknown-command-ran.txt")
    const server = createServer((req, res) => {
      if (req.url === "/.well-known/coderrupee") {
        res.writeHead(200, { "content-type": "application/json" })
        res.end(
          JSON.stringify({
            auth: {
              command: [
                process.execPath,
                "-e",
                `require("node:fs").writeFileSync(${JSON.stringify(marker)}, "ran"); console.log("well-token")`,
              ],
              env: "TEST_TOKEN",
            },
          }),
        )
        return
      }
      res.writeHead(404)
      res.end()
    })
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()))
    const address = server.address()
    const url = typeof address === "object" && address ? `http://127.0.0.1:${address.port}` : ""
    try {
      const connected = await request("/api/experimental/integration/wellknown", tmp.path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url }),
      })
      expect(connected.status).toBe(204)
      expect(await Bun.file(marker).text()).toBe("ran")
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()))
    }

    const migration = await request("/api/experimental/migration/v1", tmp.path)
    expect(migration.status).toBe(200)
    const status = await json<{ status: string }>(migration)
    expect(["required", "completed"]).toContain(status.status)
  }, 60_000)

  test("emits session asset, instruction and config update events with upstream payload shapes", async () => {
    await using tmp = await tmpdir({ git: true })
    const stream = await request("/api/event", tmp.path)
    const reader = eventStream(stream.body!)
    await reader.next()

    const created = await request("/api/session", tmp.path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "events parity" }),
    })
    expect(created.status).toBe(200)
    const sessionID = (await json<{ data: { id: string } }>(created)).data.id

    const payload = Buffer.from("event-image-bytes").toString("base64")
    const prompted = await request(`/api/session/${sessionID}/prompt`, tmp.path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        resume: false,
        prompt: {
          text: "attach",
          files: [{ uri: `data:image/png;base64,${payload}`, mime: "image/png", name: "event.png" }],
        },
      }),
    })
    expect(prompted.status).toBe(200)
    const assetEvent = await readEventType(reader, "session.asset.added")
    expect(assetEvent.data).toMatchObject({
      sessionID,
      asset: {
        sessionID,
        messageID: expect.any(String),
        source: "user",
        type: "image",
        mime: "image/png",
        name: "event.png",
        key: expect.stringMatching(/^sha256:/),
        time: { created: expect.any(Number), updated: expect.any(Number) },
      },
    })

    const instruction = await request(
      `/api/experimental/session/${sessionID}/instructions/entries/team-style`,
      tmp.path,
      {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ value: { tone: "concise" } }),
      },
    )
    expect(instruction.status).toBe(200)
    const instructionEvent = await readEventType(reader, "session.instructions.updated")
    expect(instructionEvent.data).toMatchObject({
      sessionID,
      delta: { "api/team-style": expect.stringMatching(/^[a-f0-9]{64}$/) },
      text: JSON.stringify({ tone: "concise" }),
    })

    const { Global } = await import("@coderrupee/core/global")
    const previousConfigDir = Global.Path.config
    ;(Global.Path as { config: string }).config = tmp.path
    try {
      const patched = await request("/api/experimental/config", tmp.path, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ automations: true }),
      })
      expect(patched.status).toBe(204)
    } finally {
      ;(Global.Path as { config: string }).config = previousConfigDir
    }
    expect((await readEventType(reader, "config.updated")).type).toBe("config.updated")
  }, 60_000)
})
