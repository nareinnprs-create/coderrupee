import { afterEach, describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { CLI_VERSION_FILE, INSTALLED_CLI_VERSION_FILE, readCliVersion, shimExecutableName, syncBundledCli } from "./cli-sync"

const roots: string[] = []
function tempRoot() {
  const root = mkdtempSync(join(tmpdir(), "coderrupee-cli-sync-"))
  roots.push(root)
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe("bundled CLI shim sync", () => {
  test("maps the bundled CLI name to the PATH shim name", () => {
    expect(shimExecutableName("C:/app/resources/coderrupee-cli.exe")).toBe("coderrupee.exe")
    expect(shimExecutableName("/opt/app/resources/coderrupee-cli")).toBe("coderrupee")
  })

  test("copies the bundled CLI and refreshes it when version or size changes", async () => {
    const root = tempRoot()
    const resources = join(root, "resources")
    const bin = join(root, "userData", "bin")
    mkdirSync(resources, { recursive: true })
    const cli = join(resources, "coderrupee-cli.exe")
    writeFileSync(cli, "v1-binary")
    writeFileSync(join(resources, CLI_VERSION_FILE), "1.0.0\n")

    const first = await syncBundledCli({ cliPath: cli, binDir: bin })
    expect(first).toEqual({ path: join(bin, "coderrupee.exe"), updated: true, version: "1.0.0" })
    expect(readFileSync(join(bin, "coderrupee.exe"), "utf8")).toBe("v1-binary")
    expect(readFileSync(join(bin, INSTALLED_CLI_VERSION_FILE), "utf8").trim()).toBe("1.0.0")

    const reused = await syncBundledCli({ cliPath: cli, binDir: bin })
    expect(reused?.updated).toBe(false)

    writeFileSync(join(resources, CLI_VERSION_FILE), "1.1.0\n")
    const refreshed = await syncBundledCli({ cliPath: cli, binDir: bin })
    expect(refreshed?.updated).toBe(true)
    expect(refreshed?.version).toBe("1.1.0")

    // Same version string but a different binary size must still replace the stale shim.
    writeFileSync(cli, "v2-binary-longer")
    const resized = await syncBundledCli({ cliPath: cli, binDir: bin })
    expect(resized?.updated).toBe(true)
    expect(readFileSync(join(bin, "coderrupee.exe"), "utf8")).toBe("v2-binary-longer")
  })

  test("returns undefined when no bundled CLI exists and falls back to stat identity without a version file", async () => {
    const root = tempRoot()
    expect(await syncBundledCli({ cliPath: join(root, "missing.exe"), binDir: join(root, "bin") })).toBeUndefined()

    const cli = join(root, "coderrupee-cli.exe")
    writeFileSync(cli, "binary")
    expect(await readCliVersion(cli)).toContain("6:")
  })
})
