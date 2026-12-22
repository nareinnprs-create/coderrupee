import { afterEach, describe, expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { ensureInstallManifest, installManifest } from "./install-manifest"

const roots: string[] = []
function tempRoot() {
  const root = mkdtempSync(join(tmpdir(), "coderrupee-install-manifest-"))
  roots.push(root)
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe("install manifest", () => {
  test("matches the upstream install.json field order and values", () => {
    const manifest = installManifest({ channel: "prod", root: "C:\\Users\\me\\AppData\\Local\\Programs\\@coderrupeedesktop" })
    expect(Object.keys(manifest)).toEqual(["app", "app_id", "artifact", "channel", "method", "root", "scheme"])
    expect(manifest).toEqual({
      app: "coderrupee",
      app_id: "ai.coderrupee.desktop",
      artifact: "desktop",
      channel: "stable",
      method: "direct",
      root: "C:\\Users\\me\\AppData\\Local\\Programs\\@coderrupeedesktop",
      scheme: "coderrupee",
    })
    expect(JSON.parse(JSON.stringify(manifest))).toEqual(manifest)
  })

  test("maps dev and beta channel identities", () => {
    expect(installManifest({ channel: "beta", root: "/opt/app" })).toMatchObject({
      app_id: "ai.coderrupee.desktop.beta",
      channel: "beta",
    })
    expect(installManifest({ channel: "dev", root: "/opt/app" })).toMatchObject({
      app_id: "ai.coderrupee.desktop.dev",
      channel: "dev",
    })
  })

  test("writes and repairs install.json only for packaged builds", () => {
    const root = tempRoot()
    expect(ensureInstallManifest({ packaged: false, channel: "prod", root })).toBe(false)

    expect(ensureInstallManifest({ packaged: true, channel: "prod", root })).toBe(true)
    const written = readFileSync(join(root, "install.json"), "utf8")
    expect(written).toBe(JSON.stringify(installManifest({ channel: "prod", root })))
    expect(ensureInstallManifest({ packaged: true, channel: "prod", root })).toBe(false)

    writeFileSync(join(root, "install.json"), '{"root":""}', "utf8")
    expect(ensureInstallManifest({ packaged: true, channel: "prod", root })).toBe(true)
    expect(JSON.parse(readFileSync(join(root, "install.json"), "utf8")).root).toBe(root)
  })
})
