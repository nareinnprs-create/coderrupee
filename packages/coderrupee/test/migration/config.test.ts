import { describe, expect, test } from "bun:test"
import fs from "node:fs/promises"
import path from "node:path"
import { migrateConfig } from "../../src/migration/config"
import { tempDir } from "./helpers"

async function writeJson(file: string, value: unknown) {
  await fs.mkdir(path.dirname(file), { recursive: true })
  await fs.writeFile(file, JSON.stringify(value, null, 2))
}

describe("OpenCode config migration", () => {
  test("imports config, tui and service files and strips upstream/account/secret fields", async () => {
    const root = await tempDir()
    const source = path.join(root, "config")
    const target = path.join(root, "target-config")
    await writeJson(path.join(source, "opencode.json"), {
      $schema: "https://opencode.ai/config.json",
      model: "anthropic/claude-sonnet-4",
      small_model: "anthropic/claude-haiku",
      enterprise: { url: "https://opencode.ai/enterprise" },
      provider: {
        anthropic: {
          name: "Anthropic",
          options: { apiKey: "sk-secret-value", baseURL: "https://api.opencode.ai/v1" },
          models: { "claude-sonnet-4": { name: "Claude Sonnet 4" } },
        },
        local: { name: "Local", options: { baseURL: "http://localhost:11434/v1" } },
        opencode: { name: "OpenCode Zen", options: { baseURL: "https://opencode.ai/zen/v1" } },
      },
      mcp: {
        filesystem: { type: "local", command: ["npx", "-y", "server-fs"] },
        remote: { type: "remote", url: "https://example.com/mcp" },
        upstream: { type: "remote", url: "https://mcp.opencode.ai/v1" },
      },
      plugin: ["plugin-a", ["plugin-b", { opt: 1 }]],
      permission: { edit: "ask", bash: { "rm *": "deny" } },
      agent: { reviewer: { model: "anthropic/claude-sonnet-4", prompt: "Review carefully", mode: "subagent" } },
      command: { review: { template: "Review $ARGUMENTS", agent: "reviewer" } },
      skills: { paths: ["/skills/one"] },
      experimental: { policies: [{ action: "provider.use", effect: "deny", resource: "opencode" }] },
      theme: "tokyonight",
      keybinds: { app_exit: "ctrl+q" },
      tunnel: { url: "https://tunnel.opencode.ai" },
    })
    await writeJson(path.join(source, "tui.json"), {
      theme: "opencode",
      diff_style: "stacked",
      scroll_speed: 2,
      unknown_key: true,
    })
    await writeJson(path.join(source, "service.json"), {
      port: 4100,
      hostname: "127.0.0.1",
      password: "service-password",
      remote: true,
    })

    const dry = await migrateConfig({ configDirs: [source], targetConfigDir: target, dryRun: true, force: false })
    expect(dry.status).toBe("dry-run")
    await expect(fs.stat(path.join(target, "coderrupee.json"))).rejects.toThrow()

    const report = await migrateConfig({ configDirs: [source], targetConfigDir: target, dryRun: false, force: false })
    expect(report.failed).toBe(0)
    expect(report.status).toBe("imported")

    const config = JSON.parse(await fs.readFile(path.join(target, "coderrupee.json"), "utf8"))
    expect(config.$schema).toBe("https://coderrupee.opraiz.com/config.json")
    expect(config.model).toBe("anthropic/claude-sonnet-4")
    expect(config.small_model).toBe("anthropic/claude-haiku")
    expect(config.enterprise).toBeUndefined()
    expect(config.tunnel).toBeUndefined()
    expect(config.theme).toBeUndefined()
    expect(config.keybinds).toBeUndefined()
    expect(config.provider.opencode).toBeUndefined()
    expect(config.provider.anthropic.options.apiKey).toBeUndefined()
    expect(config.provider.anthropic.options.baseURL).toBeUndefined()
    expect(config.provider.local.options.baseURL).toBe("http://localhost:11434/v1")
    expect(config.mcp.filesystem).toMatchObject({ type: "local", command: ["npx", "-y", "server-fs"] })
    expect(config.mcp.remote).toMatchObject({ type: "remote", url: "https://example.com/mcp" })
    expect(config.mcp.upstream).toBeUndefined()
    expect(config.plugin).toEqual(["plugin-a", ["plugin-b", { opt: 1 }]])
    expect(config.permission).toEqual({ edit: "ask", bash: { "rm *": "deny" } })
    expect(config.agent.reviewer.prompt).toBe("Review carefully")
    expect(config.command.review.template).toBe("Review $ARGUMENTS")
    expect(config.skills.paths).toEqual(["/skills/one"])
    expect(config.experimental.policies).toHaveLength(1)
    expect(config.server).toEqual({ port: 4100, hostname: "127.0.0.1" })
    expect(JSON.stringify(config)).not.toContain("sk-secret-value")
    expect(JSON.stringify(config)).not.toContain("service-password")
    expect(report.notes.join("\n")).toContain("stripped upstream account provider: opencode")
    expect(report.notes.join("\n")).toContain("removed inline apiKey")
    expect(report.notes.join("\n")).toContain("service.json password was not copied")

    const tui = JSON.parse(await fs.readFile(path.join(target, "tui.json"), "utf8"))
    expect(tui.$schema).toBe("https://coderrupee.opraiz.com/tui.json")
    expect(tui.theme).toBe("tokyonight")
    expect(tui.diff_style).toBe("stacked")
    expect(tui.scroll_speed).toBe(2)
    expect(tui.unknown_key).toBeUndefined()
  })

  test("maps V2-style OpenCode config keys into the CoderRupee V1 schema", async () => {
    const root = await tempDir()
    const source = path.join(root, "config")
    const target = path.join(root, "target-config")
    await writeJson(path.join(source, "opencode.json"), {
      providers: {
        custom: { name: "Custom", options: { baseURL: "http://localhost:9999/v1" } },
        opencode: { name: "Upstream" },
      },
      plugins: ["p1", { package: "p2", options: { enabled: true } }],
      permissions: [{ action: "bash", resource: "rm *", effect: "deny" }],
      agents: { reviewer: { model: "custom/model", system: "Be brief", disabled: false } },
      commands: { review: { template: "Review it", model: "custom/model", variant: "high" } },
      skills: ["/skills/a"],
      policies: [{ action: "provider.use", effect: "allow", resource: "custom" }],
      mcp: {
        servers: {
          remote: {
            type: "remote",
            url: "https://example.com/mcp",
            disabled: true,
            oauth: { client_id: "id", client_secret: "secret" },
          },
        },
      },
      snapshots: false,
    })

    const report = await migrateConfig({ configDirs: [source], targetConfigDir: target, dryRun: false, force: false })
    expect(report.failed).toBe(0)
    const config = JSON.parse(await fs.readFile(path.join(target, "coderrupee.json"), "utf8"))
    expect(config.provider.custom.options.baseURL).toBe("http://localhost:9999/v1")
    expect(config.provider.opencode).toBeUndefined()
    expect(config.plugin).toEqual(["p1", ["p2", { enabled: true }]])
    expect(config.permission).toEqual({ bash: { "rm *": "deny" } })
    expect(config.agent.reviewer).toMatchObject({ model: "custom/model", prompt: "Be brief", disable: false })
    expect(config.command.review.model).toBe("custom/model#high")
    expect(config.skills).toEqual({ paths: ["/skills/a"] })
    expect(config.experimental.policies).toHaveLength(1)
    expect(config.mcp.remote).toMatchObject({ type: "remote", enabled: false, oauth: { clientId: "id", clientSecret: "secret" } })
    expect(config.snapshot).toBe(false)
  })

  test("keeps existing target values unless --force and creates a backup on overwrite", async () => {
    const root = await tempDir()
    const source = path.join(root, "config")
    const target = path.join(root, "target-config")
    await writeJson(path.join(source, "opencode.json"), {
      model: "anthropic/claude-sonnet-4",
      default_agent: "plan",
      provider: { anthropic: { name: "From OpenCode" }, newprov: { name: "New" } },
    })
    await writeJson(path.join(target, "coderrupee.json"), {
      model: "existing/model",
      provider: { anthropic: { name: "Existing Anthropic" } },
    })

    const kept = await migrateConfig({ configDirs: [source], targetConfigDir: target, dryRun: false, force: false })
    expect(kept.failed).toBe(0)
    const config = JSON.parse(await fs.readFile(path.join(target, "coderrupee.json"), "utf8"))
    expect(config.model).toBe("existing/model")
    expect(config.default_agent).toBe("plan")
    expect(config.provider.anthropic.name).toBe("Existing Anthropic")
    expect(config.provider.newprov.name).toBe("New")
    expect(kept.notes.join("\n")).toContain("kept existing CoderRupee values for: model, provider.anthropic.name")

    const forced = await migrateConfig({ configDirs: [source], targetConfigDir: target, dryRun: false, force: true })
    expect(forced.failed).toBe(0)
    const forcedConfig = JSON.parse(await fs.readFile(path.join(target, "coderrupee.json"), "utf8"))
    expect(forcedConfig.model).toBe("anthropic/claude-sonnet-4")
    expect(forcedConfig.provider.anthropic.name).toBe("From OpenCode")
    const backup = await fs.readFile(path.join(target, "coderrupee.json.opencode-migration.bak"), "utf8")
    expect(JSON.parse(backup).model).toBe("existing/model")

    const again = await migrateConfig({ configDirs: [source], targetConfigDir: target, dryRun: false, force: true })
    expect(again.imported).toBe(0)
    expect(again.items.some((item) => item.name === "coderrupee.json" && item.status === "skipped")).toBe(true)
  })

  test("reports invalid JSON as failed without writing", async () => {
    const root = await tempDir()
    const source = path.join(root, "config")
    const target = path.join(root, "target-config")
    await fs.mkdir(source, { recursive: true })
    await fs.writeFile(path.join(source, "opencode.json"), "{ not valid json")
    const report = await migrateConfig({ configDirs: [source], targetConfigDir: target, dryRun: false, force: false })
    expect(report.failed).toBe(1)
    expect(report.status).toBe("failed")
    await expect(fs.stat(path.join(target, "coderrupee.json"))).rejects.toThrow()
  })
})
