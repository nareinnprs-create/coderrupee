import { describe, expect, test } from "bun:test"
import fs from "node:fs/promises"
import path from "node:path"
import { migrateCredentials, type CredentialEntry } from "../../src/migration/credentials"
import { tempDir } from "./helpers"

const API_KEY = "sk-ant-super-secret-value-12345"
const OAUTH_ACCESS = "oauth-access-super-secret-67890"
const WELLKNOWN_TOKEN = "wellknown-token-secret-abcde"

describe("OpenCode credentials migration", () => {
  test("requires explicit confirmation and never reports secret values", async () => {
    const root = await tempDir()
    const dir = path.join(root, "data")
    await fs.mkdir(dir, { recursive: true })
    await fs.writeFile(
      path.join(dir, "auth.json"),
      JSON.stringify({
        anthropic: { type: "api", key: API_KEY },
        "google-oauth": { type: "oauth", refresh: "r-secret", access: OAUTH_ACCESS, expires: 1234567890 },
        custom: { type: "wellknown", key: "k", token: WELLKNOWN_TOKEN },
        opencode: { type: "api", key: "upstream-account-secret" },
        broken: { type: "api" },
      }),
    )
    const written: Array<[string, CredentialEntry]> = []

    const refused = await migrateCredentials({
      authDirs: [dir],
      existing: {},
      write: async (id, info) => {
        written.push([id, info])
      },
      dryRun: false,
      force: false,
      confirmed: false,
    })
    expect(refused.status).toBe("skipped")
    expect(written).toHaveLength(0)
    expect(refused.items[0]?.detail).toContain("requires explicit --auth --yes")

    const dry = await migrateCredentials({
      authDirs: [dir],
      existing: {},
      write: async (id, info) => {
        written.push([id, info])
      },
      dryRun: true,
      force: false,
      confirmed: true,
    })
    expect(dry.imported).toBe(3)
    expect(written).toHaveLength(0)
    const dryJson = JSON.stringify(dry)
    expect(dryJson).not.toContain(API_KEY)
    expect(dryJson).not.toContain(OAUTH_ACCESS)
    expect(dryJson).not.toContain(WELLKNOWN_TOKEN)

    const applied = await migrateCredentials({
      authDirs: [dir],
      existing: { custom: { type: "wellknown", key: "old", token: "old" } },
      write: async (id, info) => {
        written.push([id, info])
      },
      dryRun: false,
      force: false,
      confirmed: true,
    })
    expect(applied.failed).toBe(1)
    expect(applied.imported).toBe(2)
    expect(applied.skipped).toBe(2)
    expect(written.map(([id]) => id).sort()).toEqual(["anthropic", "google-oauth"])
    expect(applied.items.find((item) => item.name === "opencode")?.detail).toBe("upstream account provider")
    expect(applied.items.find((item) => item.name === "custom")?.detail).toContain("existing credential kept")
    expect(applied.items.find((item) => item.name === "broken")?.status).toBe("failed")
    const appliedJson = JSON.stringify(applied)
    expect(appliedJson).not.toContain(API_KEY)
    expect(appliedJson).not.toContain(OAUTH_ACCESS)
    expect(appliedJson).not.toContain(WELLKNOWN_TOKEN)
    expect(appliedJson).not.toContain("upstream-account-secret")

    const forced = await migrateCredentials({
      authDirs: [dir],
      existing: { anthropic: { type: "api", key: API_KEY } },
      write: async (id, info) => {
        written.push([id, info])
      },
      dryRun: false,
      force: true,
      confirmed: true,
    })
    expect(forced.imported).toBe(2)
    expect(written.some(([id]) => id === "custom")).toBe(true)
    expect(forced.items.find((item) => item.name === "anthropic")?.detail).toBe("already present")
  })

  test("skips cleanly when auth.json is missing", async () => {
    const root = await tempDir()
    const report = await migrateCredentials({
      authDirs: [path.join(root, "missing")],
      existing: {},
      write: async () => {},
      dryRun: false,
      force: false,
      confirmed: true,
    })
    expect(report.status).toBe("skipped")
    expect(report.failed).toBe(0)
  })
})
