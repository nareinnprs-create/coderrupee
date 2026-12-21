import { readFile } from "node:fs/promises"
import { homedir } from "node:os"
import { join } from "node:path"

export type HexDiscovery = { url: string; token: string }

export function hexDataDir(
  platform: NodeJS.Platform = process.platform,
  env: NodeJS.ProcessEnv = process.env,
  home = homedir(),
) {
  if (platform === "darwin") return join(home, "Library", "Application Support", "hex")
  if (platform === "win32") return join(env.APPDATA ?? join(home, "AppData", "Roaming"), "hex")
  return join(env.XDG_DATA_HOME ?? join(home, ".local", "share"), "hex")
}

export function parseHexDiscovery(raw: string): HexDiscovery | undefined {
  try {
    const value: unknown = JSON.parse(raw)

    if (!value || typeof value !== "object" || Array.isArray(value)) return
    const record = value as Record<string, unknown>
    const port = record.port
    const token = record.token

    if (typeof port !== "number" || !Number.isInteger(port) || port <= 0 || port > 65535) return
    if (typeof token !== "string" || !token.trim()) return

    return { url: `http://127.0.0.1:${port}`, token: token.trim() }
  } catch {
    return
  }
}

export async function readHexDiscovery() {
  const file = join(hexDataDir(), "local-api.json")
  const raw = await readFile(file, "utf8").catch(() => undefined)

  return raw ? parseHexDiscovery(raw) : undefined
}
