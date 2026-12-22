import { afterEach, describe, expect, test } from "bun:test"
import { Context } from "effect"
import { OpenApi } from "effect/http-api"
import { readFileSync } from "node:fs"
import path from "node:path"
import { EventManifest } from "@coderrupee/schema/event-manifest"
import { PublicApi } from "../../src/server/routes/instance/httpapi/public"
import { HttpApiApp } from "../../src/server/routes/instance/httpapi/server"
import { resetDatabase } from "../fixture/db"
import { disposeAllInstances, tmpdir } from "../fixture/fixture"

const fixture = (name: string) =>
  JSON.parse(readFileSync(path.resolve(import.meta.dir, "../../../../specs/opencode-2.6.6", name), "utf8"))

// Hosted/architecture-only plus deferred non-hosted surfaces documented in
// specs/opencode-2.6.6/parity-skip-list.md.
const SKIP_ROUTE_PATTERNS: RegExp[] = [
  /^[A-Z]+ \/api\/experimental\/machine/,
  /^[A-Z]+ \/api\/experimental\/space\//,
  /^[A-Z]+ \/api\/rpc\//,
  /^[A-Z]+ \/api\/experimental\/client-mcp/,
  /^[A-Z]+ \/api\/experimental\/browser\/tunnel$/,
  /^[A-Z]+ \/api\/integration\/[^/]+\/connect\/(oauth|external)/,
]

const EVENT_ALIASES: Record<string, string> = {
  "session.agent.selected": "session.next.agent.switched",
  "session.model.selected": "session.next.model.switched",
  "session.moved": "session.next.moved",
  "session.renamed": "session.next.renamed",
  "session.metadata.updated": "session.next.metadata.updated",
  "session.permissions": "session.next.permissions",
  "session.viewed": "session.next.viewed",
  "session.archived": "session.next.archived",
  "session.unarchived": "session.next.unarchived",
  "session.forked": "session.next.forked",
  "session.inbox.enqueued": "session.next.inbox.enqueued",
  "session.inbox.cancelled": "session.next.inbox.cancelled",
  "session.inbox.delivery.changed": "session.next.inbox.delivery.changed",
  "session.synthetic": "session.next.synthetic",
  "session.shell.started": "session.next.shell.started",
  "session.shell.ended": "session.next.shell.ended",
  "session.step.started": "session.next.step.started",
  "session.step.streamed": "session.next.step.streamed",
  "session.step.ended": "session.next.step.ended",
  "session.step.failed": "session.next.step.failed",
  "session.text.started": "session.next.text.started",
  "session.text.delta": "session.next.text.delta",
  "session.text.ended": "session.next.text.ended",
  "session.reasoning.started": "session.next.reasoning.started",
  "session.reasoning.delta": "session.next.reasoning.delta",
  "session.reasoning.ended": "session.next.reasoning.ended",
  "session.tool.input.started": "session.next.tool.input.started",
  "session.tool.input.delta": "session.next.tool.input.delta",
  "session.tool.input.ended": "session.next.tool.input.ended",
  "session.tool.called": "session.next.tool.called",
  "session.tool.progress": "session.next.tool.progress",
  "session.tool.success": "session.next.tool.success",
  "session.tool.failed": "session.next.tool.failed",
  "session.compaction.started": "session.next.compaction.started",
  "session.compaction.delta": "session.next.compaction.delta",
  "session.compaction.ended": "session.next.compaction.ended",
  "session.revert.staged": "session.next.revert.staged",
  "session.revert.cleared": "session.next.revert.cleared",
  "session.revert.committed": "session.next.revert.committed",
}

const SKIP_EVENTS = new Set([
  "experimental.space.resync",
  "experimental.space.updated",
  "experimental.space.deleted",
  "V2Event.rpc",
])

const context = Context.empty() as Context.Context<unknown>

function request(route: string, directory: string) {
  const headers = new Headers()
  headers.set("x-coderrupee-directory", directory)
  return HttpApiApp.webHandler().handler(new Request(`http://localhost${route}`, { headers }), context)
}

const json = async <T>(response: Response) => (await response.json()) as T

afterEach(async () => {
  await disposeAllInstances()
  await resetDatabase()
})

describe("OpenCode 2.6.6 contract parity", () => {
  test("serves every non-skipped upstream route", () => {
    const upstream = fixture("openapi.json") as { paths: Record<string, Record<string, unknown>> }
    const cr = OpenApi.fromApi(PublicApi as never) as { paths: Record<string, Record<string, unknown>> }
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
  }, 120_000)

  test("covers upstream event catalog (with documented session.next alias mapping)", () => {
    const events = fixture("events.json") as { eventTypes: Array<{ eventType: string }> }
    const available = new Set(EventManifest.Latest.keys())
    const missing = events.eventTypes
      .map((item) => item.eventType)
      .filter((type) => !SKIP_EVENTS.has(type))
      .filter((type) => !available.has(EVENT_ALIASES[type] ?? type))
    expect(missing).toEqual([])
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
    ]) {
      expect(available.has(event)).toBe(true)
    }
  })

  test("reports the upstream builtin plugin capability set and websearch adapters", async () => {
    await using tmp = await tmpdir({ git: true })
    const inventory = fixture("plugin-inventory.json") as { builtin: Array<{ id: string }> }
    const listed = await request("/api/plugin", tmp.path)
    expect(listed.status).toBe(200)
    const ids = new Set(
      (await json<{ data: Array<{ id?: string }> }>(listed)).data.flatMap((item) => (item.id ? [item.id] : [])),
    )
    const missing = inventory.builtin
      .map((item) => `coderrupee.${item.id.replace(/^opencode\./, "")}`)
      .filter((id) => !ids.has(id))
    expect(missing).toEqual([])

    const websearch = fixture("websearch-providers.json") as { providers: Array<{ id: string }> }
    const providers = await request("/api/websearch/provider", tmp.path)
    expect(providers.status).toBe(200)
    const providerIds = (await json<{ data: Array<{ id: string }> }>(providers)).data.map((item) => item.id)
    for (const provider of websearch.providers) expect(providerIds).toContain(provider.id)
    expect(providerIds).toContain("perplexity")
  }, 120_000)
})
