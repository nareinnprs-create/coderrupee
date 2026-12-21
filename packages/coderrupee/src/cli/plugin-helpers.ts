import { EOL } from "node:os"
import semver from "semver"
import { applyEdits, modify, parse as parseJsonc } from "jsonc-parser"
import { parsePluginSpecifier } from "../plugin/shared"
import { errorMessage } from "../util/error"

export const BUILTIN_PLUGINS = [
  "internal:home-footer",
  "internal:home-tips",
  "internal:sidebar-context",
  "internal:sidebar-mcp",
  "internal:sidebar-lsp",
  "internal:sidebar-todo",
  "internal:sidebar-files",
  "internal:sidebar-footer",
  "internal:notifications",
  "internal:plugin-manager",
  "which-key",
  "diff-viewer",
  "stats",
  "merman",
] as const

export function formatPluginList(specs: ReadonlyArray<string>, builtin = false) {
  const lines = specs.map((spec) => `- ${spec}`)
  if (builtin) {
    for (const item of BUILTIN_PLUGINS) lines.push(`- ${item} (built-in)`)
  }
  if (lines.length === 0) return "No plugins configured"
  return lines.join("\n")
}

export type PluginCheckItem = {
  runtime: "Server" | "TUI"
  target: string
  name: string
  version?: string
  outdated: boolean
  error?: string
}

export async function checkPluginSpecs(
  specs: readonly string[],
  deps: { fetch?: typeof fetch; registry?: string } = {},
): Promise<PluginCheckItem[]> {
  const fetcher = deps.fetch ?? fetch
  const registry = (deps.registry ?? "https://registry.npmjs.org").replace(/\/+$/, "")
  const unique = [...new Set(specs)]
  const items = await Promise.all(
    unique.map(async (spec): Promise<PluginCheckItem | undefined> => {
      if (!spec || spec.startsWith("file:") || spec.startsWith(".") || spec.startsWith("/") || spec.startsWith("-"))
        return undefined
      const parsed = parsePluginSpecifier(spec)
      if (!parsed.pkg) return undefined
      const current = parsed.version && parsed.version !== "latest" ? parsed.version.replace(/^[\^~]/, "") : undefined
      try {
        const response = await fetcher(`${registry}/${encodeURIComponent(parsed.pkg).replace("%40", "@")}/latest`, {
          signal: AbortSignal.timeout(15_000),
        })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const body = (await response.json()) as { version?: unknown }
        if (typeof body.version !== "string") throw new Error("Missing version in registry response")
        const latest = body.version
        const outdated =
          current !== undefined && semver.valid(current) !== null && semver.valid(latest) !== null
            ? semver.gt(latest, current)
            : false
        return {
          runtime: "Server",
          target: spec,
          name: parsed.pkg,
          version: current ?? latest,
          outdated,
        }
      } catch (error) {
        return {
          runtime: "Server",
          target: spec,
          name: parsed.pkg,
          version: current,
          outdated: false,
          error: errorMessage(error),
        }
      }
    }),
  )
  return items.filter((item): item is PluginCheckItem => item !== undefined)
}

export function formatPluginCheck(items: readonly PluginCheckItem[]) {
  return ["Server", "TUI"]
    .flatMap((runtime) => {
      const rows = items.filter((item) => item.runtime === runtime)
      if (!rows.length) return []
      return [
        runtime,
        ...rows.map(
          (item) =>
            `  ${item.name}${item.version ? ` ${item.version}` : ""} (${item.error ? "check failed" : item.outdated ? "update available" : "current"})`,
        ),
      ]
    })
    .join(EOL)
}

export function removePluginFromConfigText(text: string, spec: string) {
  const errors: unknown[] = []
  const data = parseJsonc(text, errors as never, { allowTrailingComma: true }) as Record<string, unknown> | undefined
  if (!data || typeof data !== "object" || Array.isArray(data)) return { text, removed: false }
  const list = data.plugin
  if (!Array.isArray(list)) return { text, removed: false }
  const specOf = (item: unknown) =>
    typeof item === "string" ? item : Array.isArray(item) && typeof item[0] === "string" ? item[0] : undefined
  const targetPkg = parsePluginSpecifier(spec).pkg
  const matches = (item: unknown) => {
    const current = specOf(item)
    if (!current) return false
    if (current === spec) return true
    if (current.startsWith("file:") || spec.startsWith("file:")) return false
    return parsePluginSpecifier(current).pkg === targetPkg
  }
  const filtered = list.filter((item) => !matches(item))
  if (filtered.length === list.length) return { text, removed: false }
  const updated = applyEdits(
    text,
    modify(text, ["plugin"], filtered, { formattingOptions: { tabSize: 2, insertSpaces: true } }),
  )
  return { text: updated, removed: true }
}

