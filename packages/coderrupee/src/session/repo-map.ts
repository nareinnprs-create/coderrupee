import path from "path"

const EXPORT_PATTERNS = [
  /export\s+(?:default\s+)?(?:async\s+)?function\s*\*?\s+([A-Za-z_$][\w$]*)/g,
  /export\s+(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/g,
  /export\s+const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/g,
  /export\s+interface\s+([A-Za-z_$][\w$]*)/g,
  /export\s+type\s+([A-Za-z_$][\w$]*)\s*=/g,
  /export\s+enum\s+([A-Za-z_$][\w$]*)/g,
]
// Indented method definitions: the signature opens "(" and closes with "{" on the same line,
// which separates real methods from indented call statements. Lexical, so multi-line params are missed.
const METHOD_PATTERN = /^[ \t]+(?:public |private |protected |static |readonly |async )*([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*(?::\s*[^;=]+)?\{/gm

const NAME_PATTERN = /^[A-Za-z_$][\w$]*$/
const NOT_METHODS = new Set(["if", "for", "while", "switch", "catch", "return", "function", "constructor", "new", "typeof"])

const MAX_FILES = 2_000
const MAX_CHARS = 8_000

/** Exported function/class/type names plus class methods, found lexically — no parse tree. */
export function extractSymbols(file: string, content: string) {
  const symbols: string[] = []
  const seen = new Set<string>()
  const add = (name: string) => {
    if (!NAME_PATTERN.test(name) || NOT_METHODS.has(name) || seen.has(name)) return
    seen.add(name)
    symbols.push(name)
  }

  for (const pattern of EXPORT_PATTERNS) for (const match of content.matchAll(pattern)) add(match[1])
  for (const match of content.matchAll(METHOD_PATTERN)) add(match[1])
  return { file: normalize(file), symbols }
}

function normalize(file: string) {
  return file.split(/[\\/]/).join("/")
}

function relative(file: string, root: string) {
  const rel = path.posix.relative(normalize(root), normalize(file))
  return rel.startsWith("..") ? normalize(file) : rel
}

export type MapEntry = { readonly file: string; readonly symbols: readonly string[] }

/**
 * Compact repo structure: one line per file with its symbols, capped so the map stays a summary.
 * Callers pass the project's own file listing; entry order is the output order.
 */
export function render(entries: readonly MapEntry[], root: string) {
  const lines: string[] = []
  let size = 0
  for (const entry of entries.slice(0, MAX_FILES)) {
    if (entry.symbols.length === 0) continue
    const line = `${relative(entry.file, root)}: ${entry.symbols.join(" ")}`
    if (size + line.length > MAX_CHARS) {
      lines.push(`… more files not shown`)
      break
    }
    lines.push(line)
    size += line.length + 1
  }
  return lines.join("\n")
}

export * as RepoMap from "./repo-map"
