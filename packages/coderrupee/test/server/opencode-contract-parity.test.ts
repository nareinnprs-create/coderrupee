import { afterEach, describe, expect, test } from "bun:test"
import { Context } from "effect"
import { OpenApi } from "effect/http-api"
import { readFileSync } from "node:fs"
import path from "node:path"
import { EventManifest } from "@coderrupee/schema/event-manifest"
import { SessionDurable } from "@coderrupee/schema/durable-event-manifest"
import { PublicApi } from "../../src/server/routes/instance/httpapi/public"
import { HttpApiApp } from "../../src/server/routes/instance/httpapi/server"
import { resetDatabase } from "../fixture/db"
import { disposeAllInstances, tmpdir } from "../fixture/fixture"

const fixture = (name: string) =>
  JSON.parse(readFileSync(path.resolve(import.meta.dir, "../../../../specs/opencode-2.6.7", name), "utf8"))

// Hosted/architecture-only surfaces documented in specs/opencode-2.6.7/parity-skip-list.md.
const SKIP_ROUTE_PATTERNS: RegExp[] = [
  /^[A-Z]+ \/api\/experimental\/machine/,
  /^[A-Z]+ \/api\/experimental\/space\//,
  /^[A-Z]+ \/api\/rpc\//,
  /^[A-Z]+ \/api\/experimental\/client-mcp/,
  /^[A-Z]+ \/api\/experimental\/browser\/tunnel$/,
  /^[A-Z]+ \/api\/integration\/[^/]+\/connect\/(oauth|external)/,
]

const SKIP_EVENTS = new Set([
  "experimental.space.resync",
  "experimental.space.updated",
  "experimental.space.deleted",
  "V2Event.rpc",
])

const context = Context.empty() as Context.Context<unknown>

function request(route: string, directory: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers)
  headers.set("x-coderrupee-directory", directory)
  if (init.body !== undefined && !headers.has("content-type")) headers.set("content-type", "application/json")
  return HttpApiApp.webHandler().handler(new Request(`http://localhost${route}`, { ...init, headers }), context)
}

const json = async <T>(response: Response) => (await response.json()) as T

afterEach(async () => {
  await disposeAllInstances()
  await resetDatabase()
})

describe("OpenCode 2.6.7 contract parity", () => {
  test("serves every non-skipped upstream route and omits removed secret routes", () => {
    const upstream = fixture("openapi.json") as { paths: Record<string, Record<string, unknown>> }
    const cr = OpenApi.fromApi(PublicApi as never) as {
      paths: Record<string, Record<string, unknown>>
      components: { schemas: Record<string, unknown> }
    }
    const normalize = (spec: { paths: Record<string, Record<string, unknown>> }) =>
      new Set(
        Object.entries(spec.paths).flatMap(([route, item]) =>
          Object.keys(item)
            .filter((method) => ["get", "post", "put", "delete", "patch"].includes(method))
            .map((method) => `${method.toUpperCase()} ${route.replace(/\{[^}]+\}/g, "{}")}`),
        ),
      )
    const server = normalize(cr)
    const missing = [...normalize(upstream)]
      .filter((route) => !server.has(route))
      .filter((route) => !SKIP_ROUTE_PATTERNS.some((pattern) => pattern.test(route)))
      .sort()
    expect(missing).toEqual([])

    for (const route of [
      "GET /api/secret",
      "GET /api/experimental/secret",
      "PUT /api/secret",
      "PUT /api/experimental/secret",
      "DELETE /api/secret",
      "DELETE /api/experimental/secret",
    ]) {
      expect(server.has(route)).toBe(false)
    }
    expect(Object.keys(cr.components.schemas).some((name) => name.startsWith("EnvSecret."))).toBe(false)
    expect(cr.components.schemas["env_secret.updated"]).toBeUndefined()
  }, 120_000)

  test("covers upstream 2.6.7 event catalog directly", () => {
    const events = fixture("events.json") as { eventTypes: Array<{ eventType: string }> }
    const available = new Set(EventManifest.Latest.keys())
    const missing = events.eventTypes
      .map((item) => item.eventType)
      .filter((type) => !SKIP_EVENTS.has(type))
      .filter((type) => !available.has(type))
    expect(missing).toEqual([])
    expect(available.has("env_secret.updated")).toBe(false)
    for (const event of [
      "credential.updated",
      "credential.switched",
      "config.updated",
      "artifact.updated",
      "session.inbox.delivered",
      "session.step.first-token",
      "session.compaction.failed",
      "session.instructions.updated",
      "session.skill.activated",
      "session.retry.scheduled",
      "session.message.content.updated",
      "session.tool.durable",
      "session.asset.added",
      "session.asset.updated",
      "session.asset.removed",
      "session.agent.selected",
      "session.text.delta",
      "session.tool.called",
    ]) {
      expect(available.has(event)).toBe(true)
    }
    for (const type of [
      "session.tool.durable",
      "session.instructions.updated",
      "session.skill.activated",
      "session.retry.scheduled",
    ]) {
      expect([...SessionDurable.definitions.values()].some((definition) => definition.type === type)).toBe(true)
    }
  })

  test("reports the upstream 2.6.7 builtin plugin capability set and websearch adapters", async () => {
    await using tmp = await tmpdir({ git: true })
    const inventory = fixture("plugin-inventory.json") as {
      builtin: Array<{ id: string }>
      builtinCount: number
    }
    const listed = await request("/api/plugin", tmp.path)
    expect(listed.status).toBe(200)
    const ids = new Set(
      (await json<{ data: Array<{ id?: string }> }>(listed)).data.flatMap((item) => (item.id ? [item.id] : [])),
    )
    expect(inventory.builtinCount).toBe(116)
    expect(ids.size).toBe(inventory.builtinCount)
    const missing = inventory.builtin
      .map((item) => `coderrupee.${item.id.replace(/^opencode\./, "")}`)
      .filter((id) => !ids.has(id))
    expect(missing).toEqual([])
    expect(ids.has("coderrupee.tool.env-secret")).toBe(false)
    expect(ids.has("coderrupee.tool.wait")).toBe(false)

    const websearch = fixture("websearch-providers.json") as { providers: Array<{ id: string }> }
    const providers = await request("/api/websearch/provider", tmp.path)
    expect(providers.status).toBe(200)
    const providerIds = (await json<{ data: Array<{ id: string }> }>(providers)).data.map((item) => item.id)
    for (const provider of websearch.providers) expect(providerIds).toContain(provider.id)
    expect(providerIds).toContain("perplexity")
  }, 120_000)

  test("matches the 2.6.7 feature flag response shape", async () => {
    await using tmp = await tmpdir({ git: true })
    const flags = fixture("flags.json") as { flags: Record<string, boolean> }
    const response = await request("/api/experimental/flag", tmp.path)
    expect(response.status).toBe(200)
    const body = await json<{ data: Record<string, boolean> }>(response)
    expect(Object.keys(body.data).sort()).toEqual(Object.keys(flags.flags).sort())
    expect(body.data.env_secrets).toBeUndefined()
    expect(body.data.full_codemode).toBe(false)
    expect(body.data.mcp_apps).toBe(false)
    expect(body.data.sidebar_multi_select).toBe(false)
    expect(body.data.no_project).toBe(false)
  }, 120_000)
})
