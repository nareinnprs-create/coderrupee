import { describe, expect, test } from "bun:test"
import fs from "node:fs/promises"
import path from "node:path"
import { migratePreferences } from "../../src/migration/preferences"
import { tempDir } from "./helpers"

describe("OpenCode preferences migration", () => {
  test("migrates known kv keys, model state and prompt history idempotently", async () => {
    const root = await tempDir()
    const source = path.join(root, "state")
    const target = path.join(root, "target-state")
    await fs.mkdir(source, { recursive: true })
    await fs.writeFile(
      path.join(source, "kv.json"),
      JSON.stringify({
        theme: "tokyonight",
        thinking_mode: "show",
        sidebar: "hide",
        unknown_plugin_key: { keep: false },
        animations_enabled: false,
      }),
    )
    await fs.writeFile(
      path.join(source, "model.json"),
      JSON.stringify({
        recent: [{ providerID: "anthropic", modelID: "claude-sonnet-4" }, "openai/gpt-5", { providerID: "anthropic", modelID: "claude-sonnet-4" }],
        favorite: [{ provider: "google", model: "gemini-3-pro" }],
        variant: { "anthropic/claude-sonnet-4": "high", bad: 1 },
      }),
    )
    await fs.writeFile(
      path.join(source, "prompt-history.jsonl"),
      [
        JSON.stringify({ input: "first prompt", parts: [{ type: "text", text: "first prompt" }] }),
        "not json",
        JSON.stringify({ input: "second prompt", mode: "shell", parts: [] }),
      ].join("\n") + "\n",
    )

    const dry = await migratePreferences({ stateDirs: [source], targetStateDir: target, dryRun: true, force: false })
    expect(dry.status).toBe("dry-run")
    await expect(fs.stat(path.join(target, "kv.json"))).rejects.toThrow()

    const report = await migratePreferences({ stateDirs: [source], targetStateDir: target, dryRun: false, force: false })
    expect(report.failed).toBe(0)
    const kv = JSON.parse(await fs.readFile(path.join(target, "kv.json"), "utf8"))
    expect(kv).toEqual({
      theme: "tokyonight",
      thinking_mode: "show",
      sidebar: "hide",
      animations_enabled: false,
    })
    expect(report.notes.join("\n")).toContain("skipped unknown kv.json keys: unknown_plugin_key")

    const model = JSON.parse(await fs.readFile(path.join(target, "model.json"), "utf8"))
    expect(model.recent).toEqual([
      { providerID: "anthropic", modelID: "claude-sonnet-4" },
      { providerID: "openai", modelID: "gpt-5" },
    ])
    expect(model.favorite).toEqual([{ providerID: "google", modelID: "gemini-3-pro" }])
    expect(model.variant).toEqual({ "anthropic/claude-sonnet-4": "high" })

    const history = (await fs.readFile(path.join(target, "prompt-history.jsonl"), "utf8"))
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line))
    expect(history).toEqual([
      { input: "first prompt", parts: [{ type: "text", text: "first prompt" }] },
      { input: "second prompt", parts: [], mode: "shell" },
    ])

    const second = await migratePreferences({ stateDirs: [source], targetStateDir: target, dryRun: false, force: false })
    expect(second.imported).toBe(0)
    expect(second.items.every((item) => item.status === "skipped")).toBe(true)
    const historyAgain = (await fs.readFile(path.join(target, "prompt-history.jsonl"), "utf8")).trim().split("\n")
    expect(historyAgain).toHaveLength(2)
  })

  test("keeps existing target values unless forced and backs up on overwrite", async () => {
    const root = await tempDir()
    const source = path.join(root, "state")
    const target = path.join(root, "target-state")
    await fs.mkdir(source, { recursive: true })
    await fs.mkdir(target, { recursive: true })
    await fs.writeFile(path.join(source, "kv.json"), JSON.stringify({ theme: "opencode", sidebar: "hide" }))
    await fs.writeFile(path.join(source, "model.json"), JSON.stringify({ recent: ["openai/gpt-5"], variant: { "a/b": "low" } }))
    await fs.writeFile(path.join(target, "kv.json"), JSON.stringify({ theme: "existing" }))
    await fs.writeFile(path.join(target, "model.json"), JSON.stringify({ recent: [{ providerID: "x", modelID: "y" }], variant: { "a/b": "high" } }))

    const kept = await migratePreferences({ stateDirs: [source], targetStateDir: target, dryRun: false, force: false })
    expect(kept.failed).toBe(0)
    const kv = JSON.parse(await fs.readFile(path.join(target, "kv.json"), "utf8"))
    expect(kv).toEqual({ theme: "existing", sidebar: "hide" })
    const model = JSON.parse(await fs.readFile(path.join(target, "model.json"), "utf8"))
    expect(model.recent).toEqual([
      { providerID: "x", modelID: "y" },
      { providerID: "openai", modelID: "gpt-5" },
    ])
    expect(model.variant["a/b"]).toBe("high")
    expect(kept.notes.join("\n")).toContain("theme")

    const forced = await migratePreferences({ stateDirs: [source], targetStateDir: target, dryRun: false, force: true })
    expect(forced.failed).toBe(0)
    const forcedKv = JSON.parse(await fs.readFile(path.join(target, "kv.json"), "utf8"))
    expect(forcedKv.theme).toBe("opencode")
    const backup = JSON.parse(await fs.readFile(path.join(target, "kv.json.opencode-migration.bak"), "utf8"))
    expect(backup.theme).toBe("existing")
    const forcedModel = JSON.parse(await fs.readFile(path.join(target, "model.json"), "utf8"))
    expect(forcedModel.variant["a/b"]).toBe("low")
  })

  test("skips cleanly when there are no preference files", async () => {
    const root = await tempDir()
    const report = await migratePreferences({
      stateDirs: [path.join(root, "missing")],
      targetStateDir: path.join(root, "target"),
      dryRun: false,
      force: false,
    })
    expect(report.status).toBe("skipped")
    expect(report.failed).toBe(0)
  })
})
