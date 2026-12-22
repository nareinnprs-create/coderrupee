#!/usr/bin/env bun
/**
 * Read-only extractor for the installed OpenCode reference service.
 *
 * Reads the local service registration (never logs or writes its password), calls a
 * fixed allow-list of GET endpoints, redacts secrets, and writes fixtures under
 * specs/opencode-2.6.6/. No endpoint mutates server state.
 *
 * Usage: bun run script/extract-opencode-contract.ts [--service-file <path>] [--out <dir>]
 */
import { mkdir, readFile, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"

type Service = { url: string; password: string; version?: string; id?: string }
type Json = Record<string, any>

const args = process.argv.slice(2)
const argValue = (name: string) => {
  const index = args.indexOf(name)
  return index === -1 ? undefined : args[index + 1]
}

const serviceFile =
  argValue("--service-file") ?? path.join(os.homedir(), ".local", "state", "opencode", "service.json")
const outDir = path.resolve(argValue("--out") ?? path.join("specs", "opencode-2.6.6"))
const service = JSON.parse(await readFile(serviceFile, "utf8")) as Service
if (!service.url || !service.password) throw new Error("service registration is missing url/password")
const base = service.url.replace(/\/+$/, "")
const auth = "Basic " + Buffer.from(`opencode:${service.password}`).toString("base64")

async function getJson(route: string): Promise<Json> {
  const response = await fetch(base + route, {
    headers: { authorization: auth, accept: "application/json" },
    signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) throw new Error(`GET ${route} -> ${response.status}`)
  return (await response.json()) as Json
}

const SECRET_KEY = /^(api[-_]?key|password|secret|token|access|refresh|authorization|cookie|value|account[-_]?id|org[-_]?id)$/i
function redact(value: unknown, key = ""): unknown {
  if (SECRET_KEY.test(key) && value !== null && value !== undefined) return "[redacted]"
  if (typeof value === "string" && /^baseURL$/i.test(key)) return value.replace(/[0-9a-f]{32}/gi, "[redacted]")
  if (Array.isArray(value)) return value.map((item) => redact(item))
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Json).map(([k, v]) => [k, k === "headers" ? "[redacted]" : redact(v, k)]),
    )
  }
  return value
}

function redactHome(value: string) {
  const home = os.homedir()
  return home ? value.split(home).join("~").split(home.replaceAll("\\", "/")).join("~") : value
}

const write = async (name: string, value: unknown) => {
  await writeFile(path.join(outDir, name), JSON.stringify(value, null, 2) + "\n")
  console.log(`wrote ${path.join(outDir, name)}`)
}

await mkdir(outDir, { recursive: true })

const openapi = await getJson("/openapi.json")
if (/sk-[A-Za-z0-9]{12}|cfat_[A-Za-z0-9]/.test(JSON.stringify(openapi))) {
  throw new Error("refusing to write openapi.json: possible secret literal found")
}
await write("openapi.json", openapi)

const schemas = Object.keys(openapi.components?.schemas ?? {}).sort()
const v2 = openapi.components?.schemas?.V2Event
const eventRefs: string[] = (v2?.anyOf ?? v2?.oneOf ?? [])
  .map((item: Json) => (typeof item?.$ref === "string" ? item.$ref.replace("#/components/schemas/", "") : undefined))
  .filter((item: unknown): item is string => typeof item === "string")
const events = {
  source: "openapi.json#/components/schemas/V2Event",
  eventTypes: eventRefs.map((name) => {
    const schema = openapi.components?.schemas?.[name]
    return {
      name,
      eventType: schema?.properties?.type?.enum?.[0] ?? name,
      durable: schema?.properties?.durable !== undefined,
      schema,
    }
  }),
  durableSessionEventSchema: openapi.components?.schemas?.["Session.Event.Durable"] ?? null,
}
await write("events.json", events)
await write("schema-list.json", { count: schemas.length, schemas })

const plugin = await getJson("/api/plugin")
const builtin = (plugin.data ?? []).filter((item: Json) => item?.source?.type === "builtin")
await write("plugin-inventory.json", {
  version: service.version,
  builtin: builtin.map((item: Json) => ({
    id: item.id,
    source: item.source,
    features: item.features,
    state: item.state,
  })),
  builtinCount: builtin.length,
  externalCount: (plugin.data ?? []).length - builtin.length,
})

const agents = await getJson("/api/agent")
await write("builtin-agents.json", {
  agents: (agents.data ?? []).map((agent: Json) => ({
    id: agent.id,
    name: agent.name,
    description: agent.description,
    mode: agent.mode,
    hidden: agent.hidden,
    permissions: agent.permissions,
    system: agent.system,
  })),
})

const commands = await getJson("/api/command")
await write("builtin-commands.json", {
  commands: (commands.data ?? []).map((command: Json) => ({
    name: command.name,
    description: command.description,
  })),
})

// User-installed skills dominate this endpoint; keep metadata only and redact home paths.
const skills = await getJson("/api/skill")
await write("builtin-skills.json", {
  skills: (skills.data ?? []).map((skill: Json) => ({
    id: skill.id,
    name: skill.name,
    description: skill.description,
    path: typeof skill.path === "string" ? redactHome(skill.path) : undefined,
  })),
})

const providers = await getJson("/api/provider")
await write("provider-inventory.json", {
  providers: (providers.data ?? []).map((provider: Json) => ({
    id: provider.id,
    integrationID: provider.integrationID,
    name: provider.name,
    activation: provider.activation,
    package: provider.package,
    settingsKeys: Object.keys(provider.settings ?? {}).sort(),
    settings: redact(provider.settings ?? {}),
  })),
})

const integrations = await getJson("/api/integration")
await write("integration-catalog.json", {
  integrations: (integrations.data ?? []).map((integration: Json) => ({
    id: integration.id,
    name: integration.name,
    methods: (integration.methods ?? []).map((method: Json) =>
      method?.type === "env" ? { type: "env", names: method.names } : { type: method?.type },
    ),
  })),
})

const flags = await getJson("/api/experimental/flag")
await write("flags.json", { flags: flags.data ?? {} })

const websearch = await getJson("/api/websearch/provider")
await write("websearch-providers.json", { providers: websearch.data ?? [] })

const migration = await getJson("/api/experimental/migration/v1")
await write("migration-v1.json", migration)

const config = await getJson("/api/config")
const documents = Array.isArray(config) ? config : Array.isArray(config.data) ? config.data : []
await write("config-shape.json", {
  documents: documents.map((entry: Json) => ({
    type: entry.type,
    keys: entry.info && typeof entry.info === "object" ? Object.keys(entry.info).sort() : [],
  })),
})
