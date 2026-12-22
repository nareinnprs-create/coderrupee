export * as MigrationConfig from "./config"

import fs from "node:fs/promises"
import path from "node:path"
import { isDeepStrictEqual } from "node:util"
import { Exit, Schema } from "effect"
import { ConfigV1 } from "@coderrupee/core/v1/config/config"
import { ConfigV2Compat } from "../config/v2-compat"
import {
  backupFile,
  emptySection,
  finalizeSection,
  isRecord,
  readJsoncFile,
  writeJsonAtomic,
  type SectionReport,
} from "./util"

const CONFIG_SCHEMA = "https://coderrupee.opraiz.com/config.json"
const TUI_SCHEMA = "https://coderrupee.opraiz.com/tui.json"

const TUI_KEYS = new Set([
  "$schema",
  "theme",
  "keybinds",
  "plugin",
  "plugin_enabled",
  "leader_timeout",
  "attention",
  "prompt",
  "scroll_speed",
  "scroll_acceleration",
  "diff_style",
  "cursor",
  "mouse",
])

const V1_KEYS = new Set([
  "$schema",
  "auth",
  "shell",
  "logLevel",
  "server",
  "command",
  "templates",
  "skills",
  "references",
  "reference",
  "watcher",
  "snapshot",
  "plugin",
  "share",
  "autoshare",
  "autoupdate",
  "channel",
  "warming",
  "disabled_providers",
  "enabled_providers",
  "model",
  "small_model",
  "default_agent",
  "subagent_depth",
  "subagent_models",
  "username",
  "automations",
  "timezone",
  "mode",
  "agent",
  "provider",
  "localModels",
  "telegram",
  "sandbox",
  "slack",
  "mcp",
  "formatter",
  "lsp",
  "instructions",
  "stack",
  "layout",
  "permission",
  "tools",
  "webPolicy",
  "attachment",
  "enterprise",
  "tool_output",
  "budget",
  "verification",
  "workspaces",
  "freeModel",
  "router",
  "compaction",
  "experimental",
])

const UPSTREAM_HOSTS = new Set(["opencode.ai", "api.opencode.ai", "console.opencode.ai", "app.opencode.ai"])

function isUpstreamUrl(value: unknown) {
  if (typeof value !== "string") return false
  try {
    const url = new URL(value)
    const host = url.hostname.toLowerCase()
    return UPSTREAM_HOSTS.has(host) || host.endsWith(".opencode.ai")
  } catch {
    return /(^|\/\/)([a-z0-9-]+\.)*opencode\.ai(\/|$)/i.test(value)
  }
}

function mergeObjects(base: Record<string, unknown>, extra: Record<string, unknown>) {
  const result: Record<string, unknown> = { ...base }
  for (const [key, value] of Object.entries(extra)) {
    const current = result[key]
    if (isRecord(current) && isRecord(value)) result[key] = mergeObjects(current, value)
    else if (current === undefined) result[key] = value
  }
  return result
}

function convertPermissions(value: unknown): Record<string, unknown> | undefined {
  if (typeof value === "string") return { "*": value }
  if (isRecord(value)) {
    const result: Record<string, unknown> = {}
    for (const [tool, rule] of Object.entries(value)) {
      result[tool] = isRecord(rule) ? { ...rule } : rule
    }
    return result
  }
  if (!Array.isArray(value)) return undefined
  const result: Record<string, unknown> = {}
  for (const item of value) {
    if (!isRecord(item) || typeof item.action !== "string" || typeof item.effect !== "string") continue
    const tool = item.action
    const resource = typeof item.resource === "string" ? item.resource : "*"
    const current = isRecord(result[tool]) ? (result[tool] as Record<string, unknown>) : {}
    current[resource] = item.effect
    result[tool] = current
  }
  return result
}

function convertPlugins(value: unknown): unknown[] | undefined {
  if (Array.isArray(value)) {
    return value.flatMap((item) => {
      if (typeof item === "string") return [item]
      if (isRecord(item) && typeof item.package === "string") {
        return [item.options && isRecord(item.options) ? [item.package, item.options] : item.package]
      }
      return []
    })
  }
  if (isRecord(value)) {
    return Object.entries(value).flatMap(([name, options]) =>
      options === false || options === null ? [] : [options && isRecord(options) ? [name, options] : name],
    )
  }
  return undefined
}

function convertAgents(value: unknown) {
  if (!isRecord(value)) return value
  const result: Record<string, unknown> = {}
  for (const [name, agent] of Object.entries(value)) {
    if (!isRecord(agent)) continue
    const next: Record<string, unknown> = { ...agent }
    if (next.permissions !== undefined) {
      next.permission = convertPermissions(next.permissions)
      delete next.permissions
    }
    if (next.system !== undefined && next.prompt === undefined) next.prompt = next.system
    delete next.system
    if (next.disabled !== undefined && next.disable === undefined) next.disable = next.disabled
    delete next.disabled
    if (next.request !== undefined) delete next.request
    if (next.variant !== undefined && next.model !== undefined && typeof next.model === "string") {
      next.model = `${next.model}#${String(next.variant)}`
    }
    delete next.variant
    result[name] = next
  }
  return result
}

function convertCommands(value: unknown) {
  if (!isRecord(value)) return value
  const result: Record<string, unknown> = {}
  for (const [name, command] of Object.entries(value)) {
    if (!isRecord(command)) continue
    const next: Record<string, unknown> = { ...command }
    if (next.variant !== undefined && typeof next.model === "string") next.model = `${next.model}#${String(next.variant)}`
    delete next.variant
    result[name] = next
  }
  return result
}

function convertMcp(value: unknown) {
  if (!isRecord(value)) return value
  const result: Record<string, unknown> = {}
  const nested = isRecord(value.servers) ? value.servers : undefined
  const entries = Object.entries(nested ?? value)
  for (const [name, server] of entries) {
    if (name === "timeout" && !isRecord(server)) continue
    if (!isRecord(server)) {
      result[name] = server
      continue
    }
    const next: Record<string, unknown> = { ...server }
    if (next.disabled !== undefined) {
      if (next.enabled === undefined) next.enabled = !next.disabled
      delete next.disabled
    }
    if (next.codemode !== undefined) delete next.codemode
    if (isRecord(next.oauth)) {
      const oauth = next.oauth
      next.oauth = {
        ...(oauth.client_id !== undefined ? { clientId: oauth.client_id } : {}),
        ...(oauth.client_secret !== undefined ? { clientSecret: oauth.client_secret } : {}),
        ...(oauth.scope !== undefined ? { scope: oauth.scope } : {}),
        ...(oauth.callback_port !== undefined ? { callbackPort: oauth.callback_port } : {}),
        ...(oauth.redirect_uri !== undefined ? { redirectUri: oauth.redirect_uri } : {}),
      }
    }
    if (isRecord(next.timeout)) delete next.timeout
    result[name] = next
  }
  return result
}

function sanitizeUpstream(input: Record<string, unknown>, notes: string[]) {
  const result: Record<string, unknown> = { ...input }

  for (const key of [
    "remote",
    "tunnel",
    "upstream",
    "account",
    "accounts",
    "console",
    "control_plane",
    "remote_config",
    "enterprise",
  ]) {
    if (key in result) {
      delete result[key]
      notes.push(`stripped upstream/account key: ${key}`)
    }
  }
  delete result.$schema

  if (isRecord(result.mcp)) {
    const mcp = { ...result.mcp }
    for (const [name, server] of Object.entries(mcp)) {
      if (isRecord(server) && isUpstreamUrl(server.url)) {
        delete mcp[name]
        notes.push(`stripped upstream MCP server: ${name}`)
      }
    }
    if (Object.keys(mcp).length > 0) result.mcp = mcp
    else delete result.mcp
  }

  const providers = isRecord(result.provider) ? { ...result.provider } : undefined
  if (providers) {
    for (const [id, raw] of Object.entries(providers)) {
      if (id.toLowerCase() === "opencode" || id.toLowerCase().startsWith("opencode-")) {
        delete providers[id]
        notes.push(`stripped upstream account provider: ${id}`)
        continue
      }
      if (!isRecord(raw)) continue
      const provider: Record<string, unknown> = { ...raw }
      if (isRecord(provider.options)) {
        const options: Record<string, unknown> = { ...provider.options }
        if (isUpstreamUrl(options.baseURL)) {
          delete options.baseURL
          notes.push(`stripped upstream baseURL from provider: ${id}`)
        }
        if (isUpstreamUrl(options.api)) {
          delete options.api
          notes.push(`stripped upstream api URL from provider: ${id}`)
        }
        if ("apiKey" in options) {
          delete options.apiKey
          notes.push(`removed inline apiKey from provider config: ${id}`)
        }
        provider.options = options
      }
      if (isUpstreamUrl(provider.api)) {
        delete provider.api
        notes.push(`stripped upstream api URL from provider: ${id}`)
      }
      if ("apiKey" in provider) {
        delete provider.apiKey
        notes.push(`removed inline apiKey from provider config: ${id}`)
      }
      if (isRecord(provider.headers)) {
        const headers = Object.fromEntries(
          Object.entries(provider.headers).filter(([name]) => !/^(authorization|proxy-authorization|x-api-key)$/i.test(name)),
        )
        if (Object.keys(headers).length !== Object.keys(provider.headers).length) {
          notes.push(`removed inline credential headers from provider: ${id}`)
        }
        if (Object.keys(headers).length > 0) provider.headers = headers
        else delete provider.headers
      }
      providers[id] = provider
    }
    if (Object.keys(providers).length > 0) result.provider = providers
    else delete result.provider
  }

  return result
}

function convertOpenCodeConfig(raw: Record<string, unknown>, notes: string[]) {
  const source: Record<string, unknown> = { ...raw }

  // Extract TUI keys that belong in tui.json.
  const tui: Record<string, unknown> = {}
  for (const key of ["theme", "keybinds", "scroll_speed", "scroll_acceleration", "diff_style", "cursor", "mouse"]) {
    if (source[key] !== undefined) {
      tui[key] = source[key]
      delete source[key]
    }
  }
  if (isRecord(source.tui)) {
    for (const [key, value] of Object.entries(source.tui)) {
      if (TUI_KEYS.has(key) && key !== "$schema") tui[key] = value
    }
    delete source.tui
  }

  const mapped: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(source)) {
    if (V1_KEYS.has(key)) mapped[key] = value
  }

  if (source.providers !== undefined && isRecord(source.providers)) {
    mapped.provider = mergeObjects(
      isRecord(mapped.provider) ? mapped.provider : {},
      source.providers as Record<string, unknown>,
    )
  }
  if (source.plugins !== undefined) {
    const plugins = convertPlugins(source.plugins)
    if (plugins) mapped.plugin = plugins
  }
  if (source.permissions !== undefined) {
    const permission = convertPermissions(source.permissions)
    if (permission) mapped.permission = mergeObjects(isRecord(mapped.permission) ? mapped.permission : {}, permission)
  }
  if (source.agents !== undefined) {
    mapped.agent = mergeObjects(isRecord(mapped.agent) ? mapped.agent : {}, convertAgents(source.agents) as Record<string, unknown>)
  }
  if (source.commands !== undefined) {
    mapped.command = mergeObjects(
      isRecord(mapped.command) ? mapped.command : {},
      convertCommands(source.commands) as Record<string, unknown>,
    )
  }
  if (source.policies !== undefined) {
    const experimental = isRecord(mapped.experimental) ? { ...mapped.experimental } : {}
    if (experimental.policies === undefined) experimental.policies = source.policies
    mapped.experimental = experimental
  }
  if (source.skills !== undefined && Array.isArray(source.skills)) mapped.skills = { paths: source.skills }
  if (mapped.mcp !== undefined) mapped.mcp = convertMcp(mapped.mcp)
  if (source.snapshots !== undefined && mapped.snapshot === undefined) mapped.snapshot = source.snapshots
  if (source.media !== undefined && mapped.attachment === undefined) mapped.attachment = source.media

  const sanitized = sanitizeUpstream(mapped, notes)
  delete sanitized.schema
  return { config: sanitized, tui }
}

function decodeConfig(input: Record<string, unknown>) {
  let lowered: unknown = input
  try {
    lowered = ConfigV2Compat.lower(input, "opencode-config").value
  } catch {
    // Conversion already normalized V2 keys; keep going with the raw object.
  }
  if (!isRecord(lowered)) throw new Error("Config must be an object")
  const decoded = Schema.decodeUnknownExit(ConfigV1.Info)(lowered, {
    errors: "all",
    onExcessProperty: "ignore",
  })
  if (Exit.isSuccess(decoded)) return decoded.value as Record<string, unknown>
  throw new Error("Config failed CoderRupee schema validation")
}

type MergeStats = { imported: number; skipped: number; conflicts: string[] }

function mergeValue(existing: unknown, incoming: unknown, force: boolean, prefix: string, stats: MergeStats): unknown {
  if (isDeepStrictEqual(existing, incoming)) {
    stats.skipped++
    return existing
  }
  if (isRecord(existing) && isRecord(incoming)) {
    const result: Record<string, unknown> = { ...existing }
    for (const [key, value] of Object.entries(incoming)) {
      const keyPath = prefix ? `${prefix}.${key}` : key
      if (!(key in result)) {
        result[key] = value
        stats.imported++
        continue
      }
      result[key] = mergeValue(result[key], value, force, keyPath, stats)
    }
    return result
  }
  if (force) {
    stats.imported++
    return incoming
  }
  stats.skipped++
  stats.conflicts.push(prefix || "config")
  return existing
}

function decodeTui(input: Record<string, unknown>) {
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(input)) {
    if (!TUI_KEYS.has(key) || key === "$schema") continue
    if (key === "theme" && typeof value === "string") result.theme = value
    else if (key === "keybinds" && isRecord(value)) result.keybinds = value
    else if (key === "scroll_speed" && typeof value === "number" && value >= 0.001) result.scroll_speed = value
    else if (key === "scroll_acceleration" && isRecord(value) && typeof value.enabled === "boolean") {
      result.scroll_acceleration = { enabled: value.enabled }
    } else if (key === "diff_style" && (value === "auto" || value === "stacked")) result.diff_style = value
    else if (key === "mouse" && typeof value === "boolean") result.mouse = value
    else if (key === "cursor" && isRecord(value)) result.cursor = value
    else if (key === "attention" && isRecord(value)) result.attention = value
    else if (key === "prompt" && isRecord(value)) result.prompt = value
    else if (key === "leader_timeout" && typeof value === "number" && value > 0) result.leader_timeout = value
    else if (key === "plugin" && Array.isArray(value)) result.plugin = value
    else if (key === "plugin_enabled" && isRecord(value)) result.plugin_enabled = value
  }
  return result
}

export type ConfigMigrationInput = {
  configDirs: string[]
  targetConfigDir: string
  dryRun: boolean
  force: boolean
}

/**
 * Imports OpenCode's opencode.json/jsonc, tui.json and service.json into
 * CoderRupee's global config. Existing CoderRupee values win unless `force`.
 */
export async function migrateConfig(input: ConfigMigrationInput): Promise<SectionReport> {
  const report = emptySection("config", "skipped")
  const notes = report.notes

  const opencodeFiles: string[] = []
  for (const name of ["opencode.json", "opencode.jsonc"]) {
    for (const dir of input.configDirs) {
      const file = path.join(dir, name)
      const ok = await fs
        .stat(file)
        .then((info) => info.isFile())
        .catch(() => false)
      if (ok) {
        opencodeFiles.push(file)
        break
      }
    }
  }

  let opencode: Record<string, unknown> = {}
  let hasMain = false
  for (const file of opencodeFiles) {
    try {
      const parsed = await readJsoncFile(file)
      if (!isRecord(parsed)) {
        report.failed++
        report.items.push({ name: path.basename(file), status: "failed", detail: "expected a JSON object" })
        continue
      }
      opencode = mergeObjects(opencode, parsed)
      hasMain = true
      report.items.push({ name: path.basename(file), status: "imported" })
    } catch (error) {
      report.failed++
      report.items.push({
        name: path.basename(file),
        status: "failed",
        detail: error instanceof Error ? error.message : String(error),
      })
    }
  }

  let tui: Record<string, unknown> = {}
  let hasTui = false
  const tuiFile = await firstExisting(input.configDirs, ["tui.json", "tui.jsonc"])
  if (tuiFile) {
    try {
      const parsed = await readJsoncFile(tuiFile)
      if (isRecord(parsed)) {
        tui = mergeObjects(tui, parsed)
        hasTui = true
      }
    } catch (error) {
      report.failed++
      report.items.push({
        name: path.basename(tuiFile),
        status: "failed",
        detail: error instanceof Error ? error.message : String(error),
      })
    }
  }

  const serviceFile = await firstExisting(input.configDirs, ["service.json"])
  if (serviceFile) {
    try {
      const parsed = await readJsoncFile(serviceFile)
      if (isRecord(parsed)) {
        const server: Record<string, unknown> = {}
        if (typeof parsed.port === "number") server.port = parsed.port
        if (typeof parsed.hostname === "string") server.hostname = parsed.hostname
        if (Object.keys(server).length > 0) opencode = mergeObjects(opencode, { server })
        if (parsed.password !== undefined) notes.push("service.json password was not copied (use credentials migration)")
        if (parsed.remote !== undefined) notes.push("stripped upstream/remote service route from service.json")
        if (parsed.env !== undefined) notes.push("service.json env was not copied")
        hasMain = true
        report.items.push({ name: "service.json", status: "imported" })
      }
    } catch (error) {
      report.failed++
      report.items.push({
        name: "service.json",
        status: "failed",
        detail: error instanceof Error ? error.message : String(error),
      })
    }
  }

  if (!hasMain && !hasTui) {
    report.notes.push("no OpenCode config files found")
    if (report.failed > 0) report.status = "failed"
    return finalizeSection(report, input.dryRun)
  }

  if (hasMain) {
    try {
      const converted = convertOpenCodeConfig(opencode, notes)
      if (Object.keys(converted.tui).length > 0) {
        tui = mergeObjects(converted.tui, tui)
        hasTui = true
      }
      const migrated = decodeConfig(converted.config)
      const targetFile = await pickTargetConfigFile(input.targetConfigDir)
      const existing = (await readExisting(targetFile)) ?? {}
      const stats: MergeStats = { imported: 0, skipped: 0, conflicts: [] }
      const merged = mergeValue(existing, migrated, input.force, "", stats) as Record<string, unknown>
      const validated = decodeConfig({ ...merged, $schema: CONFIG_SCHEMA })
      const next = { ...validated, $schema: CONFIG_SCHEMA }

      report.imported += stats.imported
      report.skipped += stats.skipped
      if (stats.conflicts.length > 0) {
        notes.push(`kept existing CoderRupee values for: ${stats.conflicts.join(", ")}`)
      }
      if (isDeepStrictEqual(existing, next)) {
        report.items.push({ name: path.basename(targetFile), status: "skipped", detail: "already up to date" })
      } else if (input.dryRun) {
        report.items.push({ name: path.basename(targetFile), status: "dry-run", detail: "would write config" })
      } else {
        const backup = await backupFile(targetFile)
        await writeJsonAtomic(targetFile, next)
        report.items.push({
          name: path.basename(targetFile),
          status: "imported",
          detail: backup ? `backup: ${path.basename(backup)}` : undefined,
        })
      }
    } catch (error) {
      report.failed++
      report.items.push({
        name: "config",
        status: "failed",
        detail: error instanceof Error ? error.message : String(error),
      })
    }
  }

  if (hasTui && Object.keys(tui).length > 0) {
    try {
      const decoded = decodeTui(tui)
      const targetFile = path.join(input.targetConfigDir, "tui.json")
      const existing = (await readExisting(targetFile)) ?? {}
      const stats: MergeStats = { imported: 0, skipped: 0, conflicts: [] }
      const merged = mergeValue(existing, decoded, input.force, "", stats) as Record<string, unknown>
      const next = { ...decodeTui(merged), $schema: TUI_SCHEMA }
      report.imported += stats.imported
      report.skipped += stats.skipped
      if (stats.conflicts.length > 0) notes.push(`kept existing tui.json values for: ${stats.conflicts.join(", ")}`)
      if (isDeepStrictEqual(existing, next)) {
        report.items.push({ name: "tui.json", status: "skipped", detail: "already up to date" })
      } else if (input.dryRun) {
        report.items.push({ name: "tui.json", status: "dry-run", detail: "would write tui config" })
      } else {
        const backup = await backupFile(targetFile)
        await writeJsonAtomic(targetFile, next)
        report.items.push({
          name: "tui.json",
          status: "imported",
          detail: backup ? `backup: ${path.basename(backup)}` : undefined,
        })
      }
    } catch (error) {
      report.failed++
      report.items.push({
        name: "tui.json",
        status: "failed",
        detail: error instanceof Error ? error.message : String(error),
      })
    }
  }

  if (report.failed > 0) report.status = "failed"
  else if (report.imported > 0) report.status = "imported"
  else report.status = "skipped"
  return finalizeSection(report, input.dryRun)
}

async function firstExisting(dirs: string[], names: string[]) {
  for (const dir of dirs) {
    for (const name of names) {
      const file = path.join(dir, name)
      const ok = await fs
        .stat(file)
        .then((info) => info.isFile())
        .catch(() => false)
      if (ok) return file
    }
  }
  return undefined
}

async function pickTargetConfigFile(configDir: string) {
  for (const name of ["coderrupee.jsonc", "coderrupee.json", "config.json"]) {
    const file = path.join(configDir, name)
    const ok = await fs
      .stat(file)
      .then((info) => info.isFile())
      .catch(() => false)
    if (ok) return file
  }
  return path.join(configDir, "coderrupee.json")
}

async function readExisting(file: string): Promise<Record<string, unknown> | undefined> {
  const ok = await fs
    .stat(file)
    .then((info) => info.isFile())
    .catch(() => false)
  if (!ok) return undefined
  const parsed = await readJsoncFile(file)
  return isRecord(parsed) ? parsed : undefined
}
