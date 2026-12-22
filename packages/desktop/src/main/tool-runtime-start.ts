import { execFile } from "node:child_process"
import { Notification } from "electron"
import { installTool, readInstalledVersion, type ManifestTool, type ToolPolicy } from "./tool-runtime"
import { runToolRuntime } from "./tool-runtime-service"
import { notificationIconPath } from "./windows"

const DAY = 24 * 60 * 60 * 1000

/**
 * Keeps the bundled tools current. Inert unless `CODERRUPEE_TOOLS_MANIFEST` names a manifest, so an
 * install with no manifest never phones home. Runs at start and once a day, and defers while any
 * session is running so a tool is never swapped under an agent.
 */
export function startToolRuntime(input: { url: string; password: string; log: (message: string, data?: object) => void }) {
  const manifestURL = process.env.CODERRUPEE_TOOLS_MANIFEST
  if (!manifestURL) return () => {}

  const root = process.resourcesPath
  const auth = `Basic ${Buffer.from(`coderrupee:${input.password}`).toString("base64")}`

  // Policy comes from the server config (`stack.tools`), so a team config can pin a version centrally;
  // CODERRUPEE_TOOLS_PINNED is the per-machine escape hatch.
  const policies = async (): Promise<Record<string, ToolPolicy>> => {
    const response = await fetch(new URL("/api/config", input.url), {
      headers: { authorization: auth },
      signal: AbortSignal.timeout(3000),
    }).catch(() => undefined)
    if (!response?.ok) return {}
    const entries = (await response.json().catch(() => undefined)) as
      | Array<{ type?: string; info?: { stack?: { tools?: Record<string, ToolPolicy> } } }>
      | undefined
    const merged: Record<string, ToolPolicy> = {}
    for (const entry of entries ?? []) {
      if (entry?.type !== "document" || !entry.info?.stack?.tools) continue
      Object.assign(merged, entry.info.stack.tools)
    }
    for (const name of (process.env.CODERRUPEE_TOOLS_PINNED ?? "").split(",").map((item) => item.trim()).filter(Boolean)) {
      merged[name] = "pinned"
    }
    return merged
  }

  const busy = async () => {
    const response = await fetch(new URL("/api/session/active", input.url), {
      headers: { authorization: auth },
      signal: AbortSignal.timeout(3000),
    }).catch(() => undefined)
    if (!response?.ok) return false
    const body = (await response.json().catch(() => undefined)) as { data?: Record<string, unknown> } | undefined
    return Object.keys(body?.data ?? {}).length > 0
  }

  const healthCheck = (path: string) =>
    new Promise<string>((resolve, reject) => {
      execFile(path, ["--version"], { timeout: 10_000 }, (error, stdout) => {
        if (error) return reject(error)
        resolve(stdout)
      })
    })

  const run = async () => {
    const policy = await policies()
    const result = await runToolRuntime({
      manifestURL,
      policy: (name): ToolPolicy => policy[name] ?? "auto",
      installed: (tool) => readInstalledVersion(root, tool),
      busy,
      fetchManifest: (url) =>
        fetch(url, { signal: AbortSignal.timeout(10_000) }).then((response) => (response.ok ? response.json() : undefined)),
      install: (tool: ManifestTool) =>
        installTool({
          root,
          tool,
          download: async (url) => {
            const response = await fetch(url, { signal: AbortSignal.timeout(120_000) })
            if (!response.ok) throw new Error(`GET ${url} -> ${response.status}`)
            return new Uint8Array(await response.arrayBuffer())
          },
          healthCheck: tool.kind === "binary" ? healthCheck : undefined,
        }),
      notify: (message) => {
        input.log("tool update available", { message })
        if (Notification.isSupported())
          new Notification({ title: "CoderRupee tools", body: message, icon: notificationIconPath() }).show()
      },
      bundled: ["rtk", "graphify"],
    }).catch((error) => ({ status: "skipped" as const, reason: "unreachable" as const, error }))

    input.log("tool runtime pass", { result })
  }

  void run()
  const timer = setInterval(() => void run(), DAY)
  timer.unref?.()
  return () => clearInterval(timer)
}
