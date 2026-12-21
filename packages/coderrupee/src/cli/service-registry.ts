import { Global } from "@coderrupee/core/global"
import { InstallationVersion } from "@coderrupee/core/installation/version"
import { randomBytes } from "node:crypto"
import fs from "node:fs/promises"
import path from "node:path"

export type ServiceRegistration = {
  id?: string
  version?: string
  url: string
  pid: number
  password?: string
}

export type ServiceConfig = {
  remote?: boolean
  port?: number
  hostname?: string
  password?: string
  env?: Record<string, string>
}

export type ServicePaths = {
  stateDir: string
  configDir: string
  registryFile: string
  legacyRegistryFiles: string[]
  legacyPasswordFile: string
  configFile: string
}

export const CONFIG_KEYS = ["remote", "port", "hostname", "password", "env"] as const
export type ConfigKey = (typeof CONFIG_KEYS)[number]

export class InvalidServiceConfigError extends Error {
  constructor(
    readonly file: string,
    readonly issue: string,
  ) {
    super(`Invalid service config at ${file}: ${issue}`)
    this.name = "InvalidServiceConfigError"
  }
}

export class InvalidServiceRegistrationError extends Error {
  constructor(
    readonly file: string,
    readonly issue: string,
  ) {
    super(`Invalid service registration at ${file}: ${issue}`)
    this.name = "InvalidServiceRegistrationError"
  }
}

export function servicePaths(overrides: { stateDir?: string; configDir?: string } = {}): ServicePaths {
  const stateDir = overrides.stateDir ?? Global.Path.state
  const configDir = overrides.configDir ?? Global.Path.config
  return {
    stateDir,
    configDir,
    registryFile: path.join(stateDir, "service.json"),
    legacyRegistryFiles: [path.join(stateDir, "service-local.json"), path.join(stateDir, "server.json")],
    legacyPasswordFile: path.join(stateDir, "password"),
    configFile: path.join(configDir, "service.json"),
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function parseRegistration(text: string, file: string): ServiceRegistration {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (error) {
    throw new InvalidServiceRegistrationError(file, error instanceof Error ? error.message : String(error))
  }
  if (!isRecord(raw)) throw new InvalidServiceRegistrationError(file, "expected an object")
  if (typeof raw.url !== "string" || !URL.canParse(raw.url))
    throw new InvalidServiceRegistrationError(file, '["url"] must be a valid URL')
  if (typeof raw.pid !== "number" || !Number.isInteger(raw.pid) || raw.pid <= 0)
    throw new InvalidServiceRegistrationError(file, '["pid"] must be a positive integer')
  if (raw.id !== undefined && typeof raw.id !== "string")
    throw new InvalidServiceRegistrationError(file, '["id"] must be a string')
  if (raw.version !== undefined && typeof raw.version !== "string")
    throw new InvalidServiceRegistrationError(file, '["version"] must be a string')
  if (raw.password !== undefined && typeof raw.password !== "string")
    throw new InvalidServiceRegistrationError(file, '["password"] must be a string')
  return {
    id: raw.id as string | undefined,
    version: raw.version as string | undefined,
    url: raw.url,
    pid: raw.pid,
    password: raw.password as string | undefined,
  }
}

async function readOptional(file: string) {
  return fs.readFile(file, "utf8").then(
    (text) => text,
    () => undefined,
  )
}

/**
 * Reads the service registration. `state/service.json` is authoritative; missing
 * files fall back to the legacy `state/server.json` (or `service-local.json`)
 * plus the legacy `state/password` file. Invalid authoritative files are an error
 * so we never silently overwrite a registration we do not understand.
 */
export async function readRegistration(paths: ServicePaths = servicePaths()): Promise<ServiceRegistration | undefined> {
  const primary = await readOptional(paths.registryFile)
  if (primary !== undefined) {
    const registration = parseRegistration(primary, paths.registryFile)
    if (registration.password === undefined) {
      const legacy = (await readOptional(paths.legacyPasswordFile))?.trim()
      if (legacy) registration.password = legacy
    }
    return registration
  }
  const legacyPassword = (await readOptional(paths.legacyPasswordFile))?.trim() || undefined
  for (const file of paths.legacyRegistryFiles) {
    const text = await readOptional(file)
    if (text === undefined) continue
    try {
      const registration = parseRegistration(text, file)
      if (registration.password === undefined && legacyPassword) registration.password = legacyPassword
      return registration
    } catch {
      // Ignore unreadable legacy registrations; they predate the service registry.
    }
  }
  return undefined
}

export async function readRegistrationSafe(paths: ServicePaths = servicePaths()) {
  try {
    return await readRegistration(paths)
  } catch {
    return undefined
  }
}

export async function writeRegistration(registration: ServiceRegistration, paths: ServicePaths = servicePaths()) {
  await fs.mkdir(paths.stateDir, { recursive: true })
  const existing = await readOptional(paths.registryFile)
  if (existing !== undefined) parseRegistration(existing, paths.registryFile)
  const temp = paths.registryFile + "." + (registration.id ?? process.pid) + ".tmp"
  await fs.writeFile(temp, JSON.stringify(registration, null, 2) + "\n", { mode: 0o600 })
  await fs.rename(temp, paths.registryFile)
}

export async function removeRegistration(paths: ServicePaths = servicePaths()) {
  await fs.rm(paths.registryFile, { force: true }).catch(() => undefined)
}

function parseConfig(text: string, file: string): ServiceConfig {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (error) {
    throw new InvalidServiceConfigError(file, error instanceof Error ? error.message : String(error))
  }
  if (!isRecord(raw)) throw new InvalidServiceConfigError(file, "expected an object")
  const config: ServiceConfig = {}
  for (const [key, value] of Object.entries(raw)) {
    if (!CONFIG_KEYS.includes(key as ConfigKey)) {
      throw new InvalidServiceConfigError(file, `unknown key ${JSON.stringify(key)}`)
    }
    switch (key) {
      case "remote":
        if (typeof value !== "boolean") throw new InvalidServiceConfigError(file, '["remote"] must be a boolean')
        config.remote = value
        break
      case "port":
        if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 65_535)
          throw new InvalidServiceConfigError(file, '["port"] must be an integer between 1 and 65535')
        config.port = value
        break
      case "hostname":
        if (typeof value !== "string" || !value.trim())
          throw new InvalidServiceConfigError(file, '["hostname"] must be a non-empty string')
        config.hostname = value
        break
      case "password":
        if (typeof value !== "string") throw new InvalidServiceConfigError(file, '["password"] must be a string')
        config.password = value
        break
      case "env":
        if (!isRecord(value) || Object.values(value).some((item) => typeof item !== "string"))
          throw new InvalidServiceConfigError(file, '["env"] must be an object of strings')
        config.env = value as Record<string, string>
        break
    }
  }
  return config
}

export async function readConfig(paths: ServicePaths = servicePaths()): Promise<ServiceConfig> {
  const text = await readOptional(paths.configFile)
  if (text === undefined) return {}
  return parseConfig(text, paths.configFile)
}

export async function writeConfig(config: ServiceConfig, paths: ServicePaths = servicePaths()) {
  // Never replace a config we cannot parse; the user may be able to recover it.
  const existing = await readOptional(paths.configFile)
  if (existing !== undefined) parseConfig(existing, paths.configFile)
  await fs.mkdir(paths.configDir, { recursive: true })
  const temp = paths.configFile + "." + process.pid + ".tmp"
  await fs.writeFile(temp, JSON.stringify(config, null, 2) + "\n", { mode: 0o600 })
  await fs.rename(temp, paths.configFile)
}

export async function resolvePassword(paths: ServicePaths = servicePaths()): Promise<string> {
  const config = await readConfig(paths)
  if (config.password) return config.password
  const registration = await readRegistrationSafe(paths)
  if (registration?.password) return registration.password
  const legacy = (await readOptional(paths.legacyPasswordFile))?.trim()
  if (legacy) return legacy
  const generated = randomBytes(32).toString("base64url")
  await writeConfig({ ...config, password: generated }, paths)
  return generated
}

export async function getConfigValue(
  key?: string,
  name?: string,
  paths: ServicePaths = servicePaths(),
): Promise<string> {
  const config = await readConfig(paths)
  if (key === undefined) {
    const { password: _password, env, ...safe } = config
    const redactedEnv = env ? Object.fromEntries(Object.keys(env).map((item) => [item, "***"])) : undefined
    return JSON.stringify({ ...safe, ...(redactedEnv ? { env: redactedEnv } : {}) }, null, 2)
  }
  if (!CONFIG_KEYS.includes(key as ConfigKey)) throw new Error(`Unknown service config key: ${key}`)
  const selected = key as ConfigKey
  if (selected !== "env" && name !== undefined) throw new Error(`Usage: coderrupee service get ${selected}`)
  switch (selected) {
    case "remote":
      return String(config.remote ?? false)
    case "hostname":
      return config.hostname ?? ""
    case "port":
      return config.port === undefined ? "" : String(config.port)
    case "password":
      return resolvePassword(paths)
    case "env": {
      const env = config.env ?? {}
      if (name !== undefined) return env[name] ?? ""
      return JSON.stringify(
        Object.fromEntries(Object.keys(env).map((item) => [item, "***"])),
        null,
        2,
      )
    }
  }
}

export async function setConfigValue(
  key: string,
  value: string,
  nestedValue?: string,
  paths: ServicePaths = servicePaths(),
): Promise<void> {
  if (!CONFIG_KEYS.includes(key as ConfigKey)) throw new Error(`Unknown service config key: ${key}`)
  const selected = key as ConfigKey
  if (selected !== "env" && nestedValue !== undefined) throw new Error(`Usage: coderrupee service set ${selected} <value>`)
  const config = await readConfig(paths)
  switch (selected) {
    case "remote":
      if (value !== "true" && value !== "false") throw new Error("Remote must be true or false")
      await writeConfig({ ...config, remote: value === "true" }, paths)
      return
    case "hostname":
      if (!value.trim()) throw new Error("Hostname must not be empty")
      await writeConfig({ ...config, hostname: value }, paths)
      return
    case "port": {
      const port = Number(value)
      if (!Number.isInteger(port) || port < 1 || port > 65_535) throw new Error("Port must be between 1 and 65535")
      await writeConfig({ ...config, port }, paths)
      return
    }
    case "password":
      if (!value) throw new Error("Password must not be empty")
      await writeConfig({ ...config, password: value }, paths)
      return
    case "env": {
      if (nestedValue === undefined) throw new Error("Usage: coderrupee service set env <key> <value>")
      await writeConfig({ ...config, env: { ...config.env, [value]: nestedValue } }, paths)
      return
    }
  }
}

export async function unsetConfigValue(key: string, name?: string, paths: ServicePaths = servicePaths()): Promise<void> {
  if (!CONFIG_KEYS.includes(key as ConfigKey)) throw new Error(`Unknown service config key: ${key}`)
  const selected = key as ConfigKey
  if (selected !== "env" && name !== undefined) throw new Error(`Usage: coderrupee service unset ${selected}`)
  const config = await readConfig(paths)
  const { [selected]: _removed, ...rest } = config
  if (selected === "env") {
    if (name === undefined) throw new Error("Usage: coderrupee service unset env <key>")
    const env = { ...config.env }
    delete env[name]
    await writeConfig(Object.keys(env).length ? { ...rest, env } : rest, paths)
    return
  }
  await writeConfig(rest, paths)
}

export function processEnv(env: Record<string, string> | undefined) {
  if (!env) return undefined
  const { XDG_STATE_HOME: _state, ...rest } = env
  return rest
}

export function authHeaders(password?: string, username = process.env.CODERRUPEE_SERVER_USERNAME ?? "coderrupee") {
  if (!password) return undefined
  return {
    Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`,
  }
}

export type ProbeResult = {
  healthy: boolean
  status?: number
  info?: { version?: string; pid?: number; urls?: string[] }
  error?: string
}

export async function probeRegistration(registration: ServiceRegistration, timeoutMs = 2000): Promise<ProbeResult> {
  try {
    const response = await fetch(new URL("/api/info", registration.url), {
      headers: authHeaders(registration.password),
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!response.ok) return { healthy: false, status: response.status }
    const body = (await response.json()) as Record<string, unknown>
    if (!isRecord(body) || typeof body.version !== "string" || typeof body.pid !== "number") {
      return { healthy: false, status: response.status, error: "Unexpected health response" }
    }
    if (body.pid !== registration.pid) {
      return { healthy: false, error: `Registered pid ${registration.pid} does not match server pid ${body.pid}` }
    }
    return {
      healthy: true,
      status: response.status,
      info: {
        version: body.version,
        pid: body.pid,
        urls: Array.isArray(body.urls) ? body.urls.filter((item): item is string => typeof item === "string") : [],
      },
    }
  } catch (error) {
    return { healthy: false, error: error instanceof Error ? error.message : String(error) }
  }
}

export function isProcessAlive(pid: number) {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

export type ServiceState =
  | { state: "running"; url: string; registration: ServiceRegistration; info?: ProbeResult["info"] }
  | { state: "stopped"; stale?: boolean; reason?: string }

export async function serviceStatus(
  options: { paths?: ServicePaths; timeoutMs?: number; requireVersion?: boolean } = {},
): Promise<ServiceState> {
  const paths = options.paths ?? servicePaths()
  let registration: ServiceRegistration | undefined
  try {
    registration = await readRegistration(paths)
  } catch (error) {
    return { state: "stopped", stale: true, reason: error instanceof Error ? error.message : String(error) }
  }
  if (!registration) return { state: "stopped" }
  const probe = await probeRegistration(registration, options.timeoutMs)
  if (!probe.healthy) {
    return { state: "stopped", stale: true, reason: probe.error ?? `HTTP ${probe.status ?? "error"}` }
  }
  if (options.requireVersion !== false && registration.version !== undefined && registration.version !== InstallationVersion) {
    return {
      state: "stopped",
      stale: true,
      reason: `Registered server version ${registration.version ?? "unknown"} does not match ${InstallationVersion}`,
    }
  }
  return { state: "running", url: registration.url, registration, info: probe.info }
}

export async function discoverService(
  options: { paths?: ServicePaths; timeoutMs?: number; requireVersion?: boolean; removeStale?: boolean } = {},
) {
  const paths = options.paths ?? servicePaths()
  const status = await serviceStatus({ ...options, paths })
  if (status.state === "running") return status.registration
  if (status.stale && options.removeStale) await removeRegistration(paths).catch(() => undefined)
  return undefined
}

function spawnCommand() {
  const compiled = !["bun", "node", "bun.exe", "node.exe"].includes(path.basename(process.execPath).toLowerCase())
  if (compiled) return { command: process.execPath, args: ["serve", "--service"] }
  const entrypoint = process.argv[1] ? path.resolve(process.argv[1]) : undefined
  if (!entrypoint) throw new Error("Failed to resolve CLI entrypoint")
  return { command: process.execPath, args: [entrypoint, "serve", "--service"] }
}

async function signalProcess(pid: number, signal: NodeJS.Signals) {
  try {
    process.kill(pid, signal)
  } catch {
    // Process already gone.
  }
}

export async function stopService(
  options: { paths?: ServicePaths; timeoutMs?: number; spawn?: typeof import("node:child_process").spawn } = {},
) {
  const paths = options.paths ?? servicePaths()
  const timeoutMs = options.timeoutMs ?? 5000
  let registration: ServiceRegistration | undefined
  try {
    registration = await readRegistration(paths)
  } catch {
    await removeRegistration(paths)
    return
  }
  if (!registration) return
  // Only signal the PID after authenticating the server, so a stale registration
  // pointing at a recycled PID cannot kill an unrelated process.
  const probe = await probeRegistration(registration)
  if (probe.healthy) {
    await signalProcess(registration.pid, "SIGTERM")
    const deadline = Date.now() + timeoutMs
    while (Date.now() < deadline && isProcessAlive(registration.pid)) {
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
    if (isProcessAlive(registration.pid)) await signalProcess(registration.pid, "SIGKILL")
  }
  await removeRegistration(paths)
}

export async function ensureService(
  options: { paths?: ServicePaths; timeoutMs?: number; spawnFn?: typeof import("node:child_process").spawn } = {},
): Promise<string> {
  const paths = options.paths ?? servicePaths()
  const timeoutMs = options.timeoutMs ?? 20_000
  const running = await discoverService({ paths, requireVersion: true })
  if (running) return running.url

  // A compatible server is not running. Stop a verified server with a different
  // version, then remove any stale registration left by a dead process.
  const incompatible = await discoverService({ paths, requireVersion: false })
  if (incompatible) await stopService({ paths })
  else await removeRegistration(paths)

  const config = await readConfig(paths)
  const password = await resolvePassword(paths)
  const { spawn } = options.spawnFn ? { spawn: options.spawnFn } : await import("node:child_process")
  const { command, args } = spawnCommand()
  await new Promise<void>((resolve, reject) => {
    try {
      const child = spawn(command, args, {
        detached: true,
        stdio: "ignore",
        cwd: Global.Path.home,
        env: {
          ...process.env,
          ...processEnv(config.env),
          CODERRUPEE_SERVER_PASSWORD: password,
        },
      })
      child.once("error", reject)
      child.unref()
      resolve()
    } catch (error) {
      reject(error)
    }
  })

  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const status = await serviceStatus({ paths, timeoutMs: 500, requireVersion: true })
    if (status.state === "running") return status.url
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error("Failed to start server")
}
