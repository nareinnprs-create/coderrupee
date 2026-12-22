import { afterEach, describe, expect, test } from "bun:test"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { migrateDevProfile } from "./profile-migration"

const roots: string[] = []
function tempRoot() {
  const root = mkdtempSync(join(tmpdir(), "coderrupee-profile-migration-"))
  roots.push(root)
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

function seedDev(dir: string) {
  mkdirSync(join(dir, "coderrupee"), { recursive: true })
  mkdirSync(join(dir, "logs"), { recursive: true })
  writeFileSync(join(dir, "coderrupee.settings"), JSON.stringify({ firstLaunchOnboardingComplete: true }))
  writeFileSync(join(dir, "coderrupee.global.dat"), JSON.stringify({ "settings.v3": "{}" }))
  writeFileSync(join(dir, "logs", "main.log"), "old log")
}

describe("dev profile migration", () => {
  test("copies the dev profile into an empty prod profile once", () => {
    const root = tempRoot()
    const dev = join(root, "dev")
    const prod = join(root, "prod")
    seedDev(dev)

    const result = migrateDevProfile({
      channel: "prod",
      packaged: true,
      userDataPath: prod,
      devUserDataPath: dev,
    })

    expect(result.status).toBe("migrated")
    expect(result.copied).toContain("coderrupee.settings")
    expect(result.copied).toContain("coderrupee.global.dat")
    expect(result.copied).not.toContain("logs")
    expect(readFileSync(join(prod, "coderrupee.settings"), "utf8")).toContain("firstLaunchOnboardingComplete")
    expect(existsSync(join(prod, "logs"))).toBe(false)
    expect(existsSync(join(prod, ".dev-profile-migrated"))).toBe(true)

    // One-time marker: a later launch (even with a changed dev profile) does not copy again.
    writeFileSync(join(dev, "coderrupee.settings"), JSON.stringify({ changed: true }))
    const second = migrateDevProfile({
      channel: "prod",
      packaged: true,
      userDataPath: prod,
      devUserDataPath: dev,
    })
    expect(second).toEqual({ status: "skipped", reason: "already-checked", copied: [] })
    expect(readFileSync(join(prod, "coderrupee.settings"), "utf8")).toContain("firstLaunchOnboardingComplete")
  })

  test("preserves existing prod state instead of overwriting it", () => {
    const root = tempRoot()
    const dev = join(root, "dev")
    const prod = join(root, "prod")
    seedDev(dev)
    mkdirSync(prod, { recursive: true })
    writeFileSync(join(prod, "coderrupee.settings"), JSON.stringify({ prod: true }))

    const result = migrateDevProfile({
      channel: "prod",
      packaged: true,
      userDataPath: prod,
      devUserDataPath: dev,
    })

    expect(result).toEqual({ status: "skipped", reason: "prod-has-state", copied: [] })
    expect(readFileSync(join(prod, "coderrupee.settings"), "utf8")).toContain("prod")
    expect(existsSync(join(prod, "coderrupee.global.dat"))).toBe(false)
  })

  test("ignores cache-only prod directories and skips non-prod or unpackaged runs", () => {
    const root = tempRoot()
    const dev = join(root, "dev")
    const prod = join(root, "prod")
    seedDev(dev)
    mkdirSync(join(prod, "Cache"), { recursive: true })
    mkdirSync(join(prod, "Crashpad"), { recursive: true })

    expect(
      migrateDevProfile({ channel: "prod", packaged: false, userDataPath: prod, devUserDataPath: dev }),
    ).toEqual({ status: "skipped", reason: "not-prod", copied: [] })
    expect(
      migrateDevProfile({ channel: "beta", packaged: true, userDataPath: prod, devUserDataPath: dev }),
    ).toEqual({ status: "skipped", reason: "not-prod", copied: [] })

    const migrated = migrateDevProfile({ channel: "prod", packaged: true, userDataPath: prod, devUserDataPath: dev })
    expect(migrated.status).toBe("migrated")
    expect(readFileSync(join(prod, "coderrupee.settings"), "utf8")).toContain("firstLaunchOnboardingComplete")
  })
})
