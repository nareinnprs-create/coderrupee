import { installTool, parseManifest, selectUpdate, type InstallResult, type ManifestTool, type ToolManifest, type ToolPolicy } from "./tool-runtime"

/**
 * Runs one manifest pass: fetch, compare, install or notify. Deferred while a session is busy so a
 * tool is never swapped under a running agent. Injected dependencies keep it testable without a network.
 */
export type ToolRuntimeInput = {
  manifestURL?: string
  policy: (name: string) => ToolPolicy
  installed: (tool: Pick<ManifestTool, "name" | "kind">) => Promise<string | undefined>
  busy: () => Promise<boolean>
  fetchManifest: (url: string) => Promise<unknown>
  install: (tool: ManifestTool) => Promise<InstallResult>
  notify: (message: string) => void
  /** Names the app actually ships, for the coverage report. */
  bundled: readonly string[]
}

export type ToolRuntimeResult =
  | { status: "skipped"; reason: "no-manifest" | "busy" | "unreachable" }
  | {
      status: "checked"
      installed: string[]
      notified: string[]
      rejected: { name: string; reason: string }[]
      /** Manifest tools missing locally, and bundled tools the manifest does not cover. */
      coverage: { missing: string[]; uncovered: string[] }
    }

export async function runToolRuntime(input: ToolRuntimeInput): Promise<ToolRuntimeResult> {
  if (!input.manifestURL) return { status: "skipped", reason: "no-manifest" }
  if (await input.busy()) return { status: "skipped", reason: "busy" }

  const raw = await input.fetchManifest(input.manifestURL).catch(() => undefined)
  const manifest: ToolManifest | undefined = parseManifest(raw)
  if (!manifest) return { status: "skipped", reason: "unreachable" }

  const installed: string[] = []
  const notified: string[] = []
  const rejected: { name: string; reason: string }[] = []
  const missing: string[] = []

  for (const tool of manifest.tools) {
    const current = await input.installed(tool)
    if (current === undefined) missing.push(tool.name)

    const action = selectUpdate({ policy: input.policy(tool.name), installed: current, available: tool.version })
    if (action === "none") continue
    if (action === "notify") {
      notified.push(tool.name)
      input.notify(`${tool.name} ${tool.version} is available`)
      continue
    }

    // A busy session can start between the first check and this install; check again per tool.
    if (await input.busy()) return { status: "skipped", reason: "busy" }

    const result = await input.install(tool)
    if (result.status === "installed") installed.push(tool.name)
    else rejected.push({ name: tool.name, reason: result.reason })
  }

  const covered = new Set(manifest.tools.map((tool) => tool.name))
  return {
    status: "checked",
    installed,
    notified,
    rejected,
    coverage: { missing, uncovered: input.bundled.filter((name) => !covered.has(name)) },
  }
}

/**
 * Notifies when a project asks for a Node version the app's own runtime cannot satisfy. Detection
 * only: the project runtime is never replaced.
 */
export function nodeRuntimeNotice(input: {
  engines?: string
  runtime: string
}): string | undefined {
  if (!input.engines) return
  const required = /(\d+)/.exec(input.engines.replace(/\s+/g, ""))?.[1]
  const running = /^(\d+)/.exec(input.runtime)?.[1]
  if (!required || !running) return
  if (Number(running) >= Number(required)) return
  return `This project asks for Node ${input.engines}, but CoderRupee runs Node ${input.runtime}. Install Node ${required} for this project if its scripts fail.`
}
