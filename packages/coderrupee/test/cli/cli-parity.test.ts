import { describe, expect, test } from "bun:test"
import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { InstallationVersion } from "@coderrupee/core/installation/version"
import {
  formatResponseBody,
  interpolate,
  parseParams,
  rawRequest,
  resolveOperation,
  resolveRequest,
} from "../../src/cli/cmd/api"
import { extractCompletionsArg, renderCompletions } from "../../src/cli/cmd/completions"
import { parsePairingCode, pairingLinks } from "../../src/cli/cmd/pair"
import {
  formatPluginCheck,
  checkPluginSpecs,
  formatPluginList,
  removePluginFromConfigText,
} from "../../src/cli/plugin-helpers"
import { formatAgentTable } from "../../src/cli/cmd/debug/agents"
import { debugPaths } from "../../src/cli/cmd/debug/paths"
import { parseRunModel } from "../../src/cli/cmd/run/model"
import { parseCredentialsImport, serializeCredentials } from "../../src/cli/auth-transfer"
import { renderStats, statsRange } from "../../src/cli/cmd/stats-render"
import {
  getConfigValue,
  probeRegistration,
  readConfig,
  readRegistration,
  resolvePassword,
  servicePaths,
  serviceStatus,
  setConfigValue,
  unsetConfigValue,
  writeConfig,
  writeRegistration,
  type ServicePaths,
} from "../../src/cli/service-registry"
import { installStartup, startupPlan, uninstallStartup } from "../../src/cli/service-startup"
import { resolveServerConnection } from "../../src/cli/server-connection"

async function tempPaths(): Promise<ServicePaths> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "coderrupee-cli-parity-"))
  return servicePaths({ stateDir: path.join(root, "state"), configDir: path.join(root, "config") })
}

describe("api command helpers", () => {
  test("resolves operation IDs with path and query params", () => {
    expect(
      resolveOperation(
        { paths: { "/api/session/{sessionID}": { get: { operationId: "v2.session.get" } } } },
        "v2.session.get",
        { sessionID: "ses/a", workspace: "work" },
      ),
    ).toEqual({ method: "GET", path: "/api/session/ses%2Fa?workspace=work" })
  })

  test("rejects missing path parameters and parses raw requests", () => {
    expect(() =>
      resolveOperation(
        { paths: { "/api/session/{sessionID}": { get: { operationId: "v2.session.get" } } } },
        "v2.session.get",
        {},
      ),
    ).toThrow("Missing path parameter: sessionID")
    expect(rawRequest(["post", "/api/foo"])).toEqual({ method: "POST", path: "/api/foo" })
    expect(rawRequest(["v2.session.list"])).toBeUndefined()
    expect(interpolate("/api/foo/{id}", { id: "a b" })).toBe("/api/foo/a%20b")
  })

  test("parses params, headers and pretty prints JSON", () => {
    expect(parseParams(["a=1", "b=x=y"])).toEqual({ a: "1", b: "x=y" })
    expect(() => parseParams(["bad"])).toThrow("Invalid --param")
    expect(formatResponseBody('{"a":1}', "application/json")).toBe('{\n  "a": 1\n}')
    expect(formatResponseBody("plain", "text/plain")).toBe("plain")
  })

  test("loads OpenAPI from /openapi.json and falls back to /doc", async () => {
    const seen: string[] = []
    const server = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch(request) {
        const pathname = new URL(request.url).pathname
        seen.push(pathname)
        if (pathname === "/openapi.json") return new Response("missing", { status: 404 })
        if (pathname === "/doc")
          return Response.json({ paths: { "/api/foo": { get: { operationId: "v2.foo" } } } })
        return new Response("not found", { status: 404 })
      },
    })
    try {
      const request = await resolveRequest(
        { url: server.url.origin, headers: {} },
        ["v2.foo"],
        {},
      )
      expect(request).toEqual({ method: "GET", path: "/api/foo" })
      expect(seen).toEqual(["/openapi.json", "/doc"])
    } finally {
      await server.stop(true)
    }
  })
})

describe("service registry and config", () => {
  test("reads and writes allowlisted config without leaking secrets", async () => {
    const paths = await tempPaths()
    expect(await readConfig(paths)).toEqual({})
    await setConfigValue("port", "4321", undefined, paths)
    await setConfigValue("hostname", "127.0.0.1", undefined, paths)
    await setConfigValue("remote", "false", undefined, paths)
    await setConfigValue("password", "secret-pass", undefined, paths)
    await setConfigValue("env", "API_KEY", "secret-env", paths)
    expect(await readConfig(paths)).toEqual({
      port: 4321,
      hostname: "127.0.0.1",
      remote: false,
      password: "secret-pass",
      env: { API_KEY: "secret-env" },
    })
    expect(await getConfigValue("remote", undefined, paths)).toBe("false")
    expect(await getConfigValue("port", undefined, paths)).toBe("4321")
    expect(await getConfigValue("password", undefined, paths)).toBe("secret-pass")
    expect(await getConfigValue("env", "API_KEY", paths)).toBe("secret-env")
    const safe = await getConfigValue(undefined, undefined, paths)
    expect(safe).not.toContain("secret-pass")
    expect(safe).not.toContain("secret-env")
    expect(await getConfigValue("env", undefined, paths)).not.toContain("secret-env")
    await unsetConfigValue("env", "API_KEY", paths)
    await unsetConfigValue("port", undefined, paths)
    expect(await readConfig(paths)).toEqual({
      hostname: "127.0.0.1",
      remote: false,
      password: "secret-pass",
    })
    await expect(setConfigValue("port", "99999", undefined, paths)).rejects.toThrow("Port must be between 1 and 65535")
    await expect(setConfigValue("bogus", "1", undefined, paths)).rejects.toThrow("Unknown service config key")
  })

  test("refuses to overwrite invalid config files", async () => {
    const paths = await tempPaths()
    await fs.mkdir(paths.configDir, { recursive: true })
    const raw = '{"port":"4096","password":"keep-me"}\n'
    await fs.writeFile(paths.configFile, raw)
    await expect(readConfig(paths)).rejects.toThrow(`Invalid service config at ${paths.configFile}`)
    await expect(setConfigValue("port", "4097", undefined, paths)).rejects.toThrow("Invalid service config")
    expect(await fs.readFile(paths.configFile, "utf8")).toBe(raw)
    await expect(writeConfig({ port: 4098 }, paths)).rejects.toThrow("Invalid service config")
    expect(await fs.readFile(paths.configFile, "utf8")).toBe(raw)
  })

  test("generates and persists a password once", async () => {
    const paths = await tempPaths()
    const first = await resolvePassword(paths)
    expect(first.length).toBeGreaterThan(20)
    expect(await resolvePassword(paths)).toBe(first)
  })

  test("reads legacy server.json and password files", async () => {
    const paths = await tempPaths()
    await fs.mkdir(paths.stateDir, { recursive: true })
    await fs.writeFile(
      paths.legacyRegistryFiles[1]!,
      JSON.stringify({ url: "http://127.0.0.1:4096", pid: 1234 }),
    )
    await fs.writeFile(paths.legacyPasswordFile, "legacy-secret\n")
    expect(await readRegistration(paths)).toEqual({
      url: "http://127.0.0.1:4096",
      pid: 1234,
      password: "legacy-secret",
    })
  })

  test("probes registered servers and handles stale pids and versions", async () => {
    const paths = await tempPaths()
    let pid = process.pid
    let origin = ""
    const server = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch(request) {
        const url = new URL(request.url)
        if (url.pathname === "/api/info") {
          return Response.json({ version: InstallationVersion, pid, urls: [origin] })
        }
        return new Response("not found", { status: 404 })
      },
    })
    origin = server.url.origin
    try {
      const registration = {
        id: "test",
        version: InstallationVersion,
        url: origin,
        pid: process.pid,
        password: "secret",
      }
      await writeRegistration(registration, paths)
      expect(await readRegistration(paths)).toEqual(registration)
      expect((await probeRegistration(registration)).healthy).toBe(true)
      expect((await serviceStatus({ paths })).state).toBe("running")
      expect(await resolveServerConnection({ paths, autostart: false })).toMatchObject({
        url: origin,
        password: "secret",
      })
      pid = process.pid + 1
      expect((await probeRegistration(registration)).healthy).toBe(false)
      expect((await serviceStatus({ paths })).state).toBe("stopped")
      pid = process.pid
      await writeRegistration({ ...registration, version: "0.0.0-old" }, paths)
      expect((await serviceStatus({ paths })).state).toBe("stopped")
      expect((await serviceStatus({ paths, requireVersion: false })).state).toBe("running")
    } finally {
      await server.stop(true)
    }
  })

  test("resolves explicit --server connections with env password", async () => {
    const previousServer = process.env.CODERRUPEE_CLI_SERVER
    const previousPassword = process.env.CODERRUPEE_SERVER_PASSWORD
    process.env.CODERRUPEE_CLI_SERVER = "http://127.0.0.1:4096/"
    process.env.CODERRUPEE_SERVER_PASSWORD = "pw"
    try {
      const connection = await resolveServerConnection()
      expect(connection.url).toBe("http://127.0.0.1:4096")
      expect(connection.headers.Authorization).toBe(`Basic ${btoa("coderrupee:pw")}`)
    } finally {
      if (previousServer === undefined) delete process.env.CODERRUPEE_CLI_SERVER
      else process.env.CODERRUPEE_CLI_SERVER = previousServer
      if (previousPassword === undefined) delete process.env.CODERRUPEE_SERVER_PASSWORD
      else process.env.CODERRUPEE_SERVER_PASSWORD = previousPassword
    }
  })
})

describe("service startup plans", () => {
  test("creates platform-specific login entries", () => {
    const win = startupPlan({ platform: "win32", execPath: "C:\\bin\\coderrupee.exe", home: "C:\\Users\\u" })
    expect(win.commands[0]).toContain("schtasks.exe")
    expect(win.commands[0]).toContain("ONLOGON")
    expect(win.commands[0]).toContain("CoderRupeeServer")
    expect(win.removeCommands[0]).toContain("/Delete")

    const mac = startupPlan({ platform: "darwin", execPath: "/usr/local/bin/coderrupee", home: "/Users/u" })
    expect(mac.files[0]!.path).toContain("LaunchAgents")
    expect(mac.files[0]!.content).toContain("RunAtLoad")
    expect(mac.commands[0]).toEqual(["launchctl", "load", "-w", mac.files[0]!.path])

    const linux = startupPlan({
      platform: "linux",
      execPath: "/usr/bin/coderrupee",
      home: "/home/u",
      xdgConfigHome: "/home/u/.config",
    })
    expect(linux.files[0]!.path).toBe("/home/u/.config/systemd/user/coderrupee.service")
    expect(linux.files[0]!.content).toContain("ExecStart='/usr/bin/coderrupee' 'service' 'start'")
    expect(linux.commands).toEqual([
      ["systemctl", "--user", "daemon-reload"],
      ["systemctl", "--user", "enable", "--now", "coderrupee.service"],
    ])
  })

  test("dry-run and injectable runtime avoid touching the OS", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "coderrupee-startup-"))
    const plan = startupPlan({
      platform: "linux",
      execPath: "/usr/bin/coderrupee",
      home: root,
      xdgConfigHome: path.join(root, "config"),
    })
    expect(await installStartup({ dryRun: true, plan })).toBe(plan)
    await expect(fs.access(plan.files[0]!.path)).rejects.toThrow()
    const ran: string[][] = []
    const runtime = {
      run: async (command: string[]) => {
        ran.push(command)
      },
      writeFile: async (file: string, content: string) => {
        await fs.mkdir(path.dirname(file), { recursive: true })
        await fs.writeFile(file, content)
      },
      removeFile: (file: string) => fs.rm(file, { force: true }),
    }
    await installStartup({ plan, runtime })
    expect(ran).toEqual(plan.commands)
    expect(await fs.readFile(plan.files[0]!.path, "utf8")).toContain("ExecStart=")
    await uninstallStartup({ plan, runtime })
    expect(await fs.readFile(plan.files[0]!.path, "utf8").catch(() => undefined)).toBeUndefined()
  })
})

describe("completions", () => {
  test("renders real shell-specific scripts", () => {
    expect(renderCompletions("bash")).toContain("complete -F _coderrupee_completions coderrupee")
    expect(renderCompletions("zsh")).toContain("#compdef coderrupee")
    expect(renderCompletions("fish")).toContain("complete -c coderrupee")
    expect(renderCompletions("fish")).toContain("__fish_seen_subcommand_from service")
    expect(renderCompletions("powershell")).toContain("Register-ArgumentCompleter")
    expect(renderCompletions("pwsh")).toContain("Register-ArgumentCompleter")
    expect(renderCompletions("sh")).toContain("complete -F _coderrupee_completions coderrupee")
  })

  test("extracts --completions in both forms", () => {
    expect(extractCompletionsArg(["--completions", "fish"])).toBe("fish")
    expect(extractCompletionsArg(["--completions=pwsh"])).toBe("pwsh")
    expect(extractCompletionsArg(["stats"])).toBeUndefined()
    expect(() => extractCompletionsArg(["--completions"])).toThrow("--completions requires a shell")
  })
})

describe("pair and run helpers", () => {
  test("builds one-time connect links and parses pairing responses", () => {
    expect(pairingLinks(["http://127.0.0.1:4096"], "a/b")).toEqual([
      "http://127.0.0.1:4096/auth/connect/a%2Fb",
    ])
    expect(parsePairingCode({ code: "abc", expires_in: 120 })).toEqual({ code: "abc", expiresIn: 120 })
    expect(parsePairingCode({ data: { code: "nested" } })).toEqual({ code: "nested", expiresIn: 300 })
    expect(() => parsePairingCode({})).toThrow("Pairing response did not include a code")
  })

  test("parses provider/model#variant and keeps --variant separate", () => {
    expect(parseRunModel("anthropic/claude#high")).toEqual({
      model: { providerID: "anthropic", modelID: "claude" },
      variant: "high",
    })
    expect(parseRunModel("test/test-model")).toEqual({
      model: { providerID: "test", modelID: "test-model" },
      variant: undefined,
    })
    expect(parseRunModel(undefined)).toBeUndefined()
  })
})

describe("providers export/import", () => {
  test("round-trips credentials including secrets", () => {
    const credentials = {
      openai: { type: "api" as const, key: "sk-secret" },
      "coderrupee": { type: "oauth" as const, refresh: "r", access: "a", expires: 1 },
    }
    const text = serializeCredentials(credentials)
    expect(text).toContain("sk-secret")
    expect(parseCredentialsImport(text)).toEqual(credentials)
    expect(serializeCredentials(credentials, "openai")).not.toContain("oauth")
    expect(() => serializeCredentials(credentials, "missing")).toThrow("No credentials found")
    expect(parseCredentialsImport(JSON.stringify([{ providerID: "openai", type: "api", key: "k" }]))).toEqual({
      openai: { type: "api", key: "k" },
    })
    expect(() => parseCredentialsImport(JSON.stringify({ openai: { type: "api" } }))).toThrow(
      "Invalid credential entry for provider: openai",
    )
  })
})

describe("plugin helpers", () => {
  test("lists builtin plugins only when requested", () => {
    expect(formatPluginList([])).toBe("No plugins configured")
    expect(formatPluginList(["acme@1.2.3"])).toBe("- acme@1.2.3")
    expect(formatPluginList(["acme@1.2.3"], true)).toContain("- internal:plugin-manager (built-in)")
  })

  test("checks package versions and formats results", async () => {
    const calls: string[] = []
    const items = await checkPluginSpecs(["acme@1.0.0", "./local-file", "broken@1.0.0"], {
      fetch: (async (input: RequestInfo | URL) => {
        const url = String(input)
        calls.push(url)
        if (url.includes("broken")) return new Response("missing", { status: 404 })
        return Response.json({ version: "2.0.0" })
      }) as typeof fetch,
    })
    expect(calls).toHaveLength(2)
    expect(items).toEqual([
      { runtime: "Server", target: "acme@1.0.0", name: "acme", version: "1.0.0", outdated: true },
      {
        runtime: "Server",
        target: "broken@1.0.0",
        name: "broken",
        version: "1.0.0",
        outdated: false,
        error: "HTTP 404",
      },
    ])
    const output = formatPluginCheck(items)
    expect(output).toContain("Server")
    expect(output).toContain("acme 1.0.0 (update available)")
    expect(output).toContain("broken 1.0.0 (check failed)")
  })

  test("removes plugin entries while preserving comments", () => {
    const text = `{
  // keep this comment
  "plugin": [
    "acme@1.0.0",
    ["other@2.0.0", { "x": true }]
  ]
}
`
    const next = removePluginFromConfigText(text, "acme")
    expect(next.removed).toBe(true)
    expect(next.text).toContain("// keep this comment")
    expect(next.text).not.toContain("acme@1.0.0")
    expect(next.text).toContain("other@2.0.0")
    expect(removePluginFromConfigText(next.text, "acme").removed).toBe(false)
  })
})

describe("stats rendering", () => {
  const stats = {
    range: { from: Date.UTC(2026, 0, 1), to: Date.UTC(2026, 0, 8) },
    sessions: 2,
    subagents: 1,
    prompts: 4,
    steps: 6,
    tokens: { input: 10_000, output: 2_000, reasoning: 1_000, cache: { read: 5_000, write: 500 } },
    cost: 12.34,
    tools: {
      mode: "detail",
      totals: { calls: 10, succeeded: 8, failed: 2, unfinished: 0 },
      usage: [{ name: "private_tool", calls: 10, succeeded: 8, failed: 2, unfinished: 0, durationP50: 250 }],
    },
    outcomes: { completed: 2, failed: 0 },
    activeDays: 2,
    streak: 2,
    activity: [
      { date: "2026-01-02", steps: 2 },
      { date: "2026-01-03", steps: 4 },
    ],
    models: [
      {
        model: { providerID: "anthropic", id: "sonnet" },
        steps: 6,
        tokens: { input: 10_000, output: 2_000, reasoning: 1_000, cache: { read: 5_000, write: 500 } },
        cost: 12.34,
      },
    ],
  } as never
  const options = (overrides: Partial<Parameters<typeof renderStats>[1]> = {}) => ({
    label: "2026 so far",
    scope: "all projects",
    models: false,
    tools: false,
    cost: false,
    limit: 5,
    color: false,
    width: 80,
    ...overrides,
  })

  test("renders summary, cost, models and tools sections", () => {
    const summary = renderStats(stats, options())
    expect(summary).toContain("coderrupee stats · 2026 so far · all projects")
    expect(summary).toContain("2 sessions · 1 subagent")
    expect(summary).toContain("80.0% tool success")
    expect(summary).not.toContain("private_tool")
    const full = renderStats(stats, options({ cost: true, models: true, tools: true }))
    expect(full).toContain("COST & TOKENS")
    expect(full).toContain("$12.34")
    expect(full).toContain("MODELS")
    expect(full).toContain("anthropic/sonnet")
    expect(full).toContain("TOOL RELIABILITY")
    expect(full).toContain("private_tool")
  })

  test("computes day, year and all ranges", () => {
    const now = new Date()
    expect(statsRange({ days: 0, all: false }).label).toBe("today")
    expect(statsRange({ days: 7, all: false }).label).toBe("last 7 days")
    expect(statsRange({ year: 2025, all: false }).label).toBe("2025")
    expect(statsRange({ all: true })).toMatchObject({ from: undefined, label: "all time" })
    expect(statsRange({ all: false }).label).toBe(`${now.getFullYear()} so far`)
  })
})

describe("debug helpers", () => {
  test("exposes db path without dropping existing path keys", () => {
    const paths = debugPaths()
    expect(paths.db).toBeTruthy()
    expect(paths).toMatchObject({
      home: expect.any(String),
      data: expect.any(String),
      config: expect.any(String),
      cache: expect.any(String),
      state: expect.any(String),
      bin: expect.any(String),
      log: expect.any(String),
      repos: expect.any(String),
    })
  })

  test("formats agent tables", () => {
    expect(formatAgentTable([])).toBe("No agents found")
    const table = formatAgentTable([{ id: "build", mode: "primary", description: "Default" }])
    expect(table).toContain("ID")
    expect(table).toContain("build")
    expect(table).toContain("primary")
  })
})
