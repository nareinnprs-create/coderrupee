import { describe, expect, test } from "bun:test"
import fs from "node:fs/promises"
import path from "node:path"
import { tempDir } from "./helpers"

const packageDir = path.resolve(import.meta.dir, "../..")
const entry = path.join(packageDir, "src", "index.ts")

async function runCli(args: string[], env: Record<string, string>) {
  const proc = Bun.spawn(["bun", entry, ...args], {
    cwd: packageDir,
    env: { ...process.env, ...env },
    stdout: "pipe",
    stderr: "pipe",
  })
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { stdout, stderr, exitCode }
}

describe("coderrupee migrate opencode CLI", () => {
  test("reports status and dry-runs config/preferences without touching the real home", async () => {
    const root = await tempDir("coderrupee-cli-migrate-")
    const source = path.join(root, "opencode")
    await fs.mkdir(path.join(source, "config", "opencode"), { recursive: true })
    await fs.mkdir(path.join(source, "state", "opencode"), { recursive: true })
    await fs.writeFile(
      path.join(source, "config", "opencode", "opencode.json"),
      JSON.stringify({ model: "custom/model", provider: { custom: { name: "Custom" } } }),
    )
    await fs.writeFile(path.join(source, "state", "opencode", "kv.json"), JSON.stringify({ theme: "tokyonight" }))

    const env = {
      XDG_CONFIG_HOME: path.join(root, "xdg-config"),
      XDG_DATA_HOME: path.join(root, "xdg-data"),
      XDG_STATE_HOME: path.join(root, "xdg-state"),
      XDG_CACHE_HOME: path.join(root, "xdg-cache"),
      CODERRUPEE_TEST_HOME: path.join(root, "home"),
      CODERRUPEE_DISABLE_CHANNEL_DB: "1",
    }

    const status = await runCli(["migrate", "opencode", "--source", source, "--status", "--json"], env)
    expect(status.exitCode).toBe(0)
    const parsedStatus = JSON.parse(status.stdout)
    expect(parsedStatus.config.present).toBe(true)
    expect(parsedStatus.preferences.kvKeys).toBe(1)

    const dry = await runCli(
      ["migrate", "opencode", "--source", source, "--config", "--preferences", "--dry-run", "--json"],
      env,
    )
    expect(dry.exitCode).toBe(0)
    const parsedDry = JSON.parse(dry.stdout)
    expect(parsedDry.dryRun).toBe(true)
    expect(parsedDry.sections.map((section: { section: string }) => section.section)).toEqual(["config", "preferences"])
    await expect(fs.stat(path.join(root, "xdg-config", "coderrupee", "coderrupee.json"))).rejects.toThrow()
    await expect(fs.stat(path.join(root, "xdg-state", "coderrupee", "kv.json"))).rejects.toThrow()

    const applied = await runCli(
      ["migrate", "opencode", "--source", source, "--config", "--preferences", "--json"],
      env,
    )
    expect(applied.exitCode).toBe(0)
    const parsedApplied = JSON.parse(applied.stdout)
    expect(parsedApplied.totals.failed).toBe(0)
    const config = JSON.parse(await fs.readFile(path.join(root, "xdg-config", "coderrupee", "coderrupee.json"), "utf8"))
    expect(config.model).toBe("custom/model")
    expect(config.provider.custom.name).toBe("Custom")
    const kv = JSON.parse(await fs.readFile(path.join(root, "xdg-state", "coderrupee", "kv.json"), "utf8"))
    expect(kv.theme).toBe("tokyonight")
  }, 180_000)
})
