import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

export type InstallChannel = "dev" | "beta" | "prod"

export type InstallManifest = {
  app: "coderrupee"
  app_id: string
  artifact: "desktop"
  channel: "stable" | "beta" | "dev"
  method: "direct"
  root: string
  scheme: "coderrupee"
}

export function installManifest(input: { channel: InstallChannel; root: string }): InstallManifest {
  return {
    app: "coderrupee",
    app_id: input.channel === "prod" ? "ai.coderrupee.desktop" : `ai.coderrupee.desktop.${input.channel}`,
    artifact: "desktop",
    channel: input.channel === "prod" ? "stable" : input.channel,
    method: "direct",
    root: input.root,
    scheme: "coderrupee",
  }
}

/** Keep install.json beside the executable in sync with the actual install root. */
export function ensureInstallManifest(input: {
  packaged: boolean
  channel: InstallChannel
  root: string
  fileName?: string
}) {
  if (!input.packaged) return false
  const target = join(input.root, input.fileName ?? "install.json")
  const expected = JSON.stringify(installManifest(input))
  if (existsSync(target) && readFileSync(target, "utf8") === expected) return false
  writeFileSync(target, expected, "utf8")
  return true
}
