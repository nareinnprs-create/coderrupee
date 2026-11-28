// One-shot recovery: the fork's re-base commit mangled non-ASCII locale bytes into "?" runs.
// Upstream v2.2.7 (the version the fork rebased onto) holds intact catalogs. For every
// corrupted locale file: keep the fork's key order, take the upstream (branded) value for
// shared keys, fall back to the fork's English copy for fork-only keys whose stored value
// is still mojibake. English catalogs are repaired only at values that still contain "?"
// runs, so intentional fork rewording survives.
// Usage: bun script/recover-i18n.ts [--write] ; default is a dry run.
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join, relative } from "node:path"

const ROOT = join(import.meta.dir, "..", "src")
const UPSTREAM = "https://raw.githubusercontent.com/anomalyco/opencode/dev/packages/gui-plugins/src/"
const WRITE = process.argv.includes("--write")

function walk(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walk(p))
    else if (entry.name.endsWith(".ts")) out.push(p)
  }
  return out
}

/** Parse a flat `export default { ... }` catalog of string values into a key -> string map. */
function parseCatalog(text: string): Record<string, string> {
  const body = text.slice(text.indexOf("{") + 1, text.lastIndexOf("}"))
  const out: Record<string, string> = {}
  let i = 0
  const readKey = (): string | undefined => {
    while (i < body.length && /[\s,]/.test(body[i]!)) i++
    if (i >= body.length) return undefined
    if (body[i] === '"' || body[i] === "'") {
      const quote = body[i++]!
      let key = ""
      while (i < body.length && body[i] !== quote) key += body[i++]
      i++
      return key
    }
    let key = ""
    while (i < body.length && /[A-Za-z0-9_$]/.test(body[i]!)) key += body[i++]
    return key
  }
  const readString = (): string => {
    // body[i] is the opening quote
    const quote = body[i++]!
    let value = ""
    while (i < body.length) {
      if (body[i] === "\\") {
        const next = body[i + 1]!
        value += next === "n" ? "\n" : next === "t" ? "\t" : next
        i += 2
        continue
      }
      if (body[i] === quote) {
        i++
        return value
      }
      value += body[i++]
    }
    return value
  }
  while (i < body.length) {
    const key = readKey()
    if (key === undefined) break
    while (i < body.length && /\s/.test(body[i]!)) i++
    if (body[i] !== ":") continue
    i++
    while (i < body.length && /\s/.test(body[i]!)) i++
    if (body[i] === '"' || body[i] === "'") out[key] = readString()
    // Non-string values (identifiers, nested data) are skipped.
  }
  return out
}

const brand = (plugin: string, forkEn: string, value: string): string => {
  const rules: Array<[string, string]> = []
  if (!forkEn.includes("OpenCode")) rules.push(["OpenCode", "CoderRupee"])
  if (!forkEn.includes("opencode")) rules.push(["opencode", "coderrupee"])
  let out = value
  for (const [from, to] of rules) out = out.split(from).join(to)
  return out
}

const dirty = (v: string) => /\?\?/.test(v)

async function main() {
  const corrupt = walk(ROOT).filter((file) => /\\i18n\\/.test(file) && dirty(readFileSync(file, "utf8")))
  const plugins = [...new Set(corrupt.map((file) => relative(ROOT, file).split("\\")[0]!))]

  let recovered = 0
  const report: string[] = []

  for (const plugin of plugins) {
    const upstreamEn = parseCatalog(
      await (await fetch(`${UPSTREAM}${plugin}/i18n/en.ts`)).text(),
    )
    if (!Object.keys(upstreamEn).length) {
      report.push(`${plugin}: no usable upstream en catalog — skipped`)
      continue
    }
    const forkEnMod = await import(join(ROOT, plugin, "i18n", "en.ts"))
    const forkEn = forkEnMod.default as Record<string, string>

    // English: repair only values that still hold "?" runs.
    let enChanged = 0
    const enOut = Object.entries(forkEn).map(([k, v]) => {
      if (!dirty(v)) return [k, v] as [string, string]
      const up = upstreamEn[k]
      if (up === undefined) return [k, v] as [string, string]
      enChanged++
      return [k, brand(plugin, forkEn[k] ?? "", up)] as [string, string]
    })
    if (enChanged) {
      report.push(`${plugin}/i18n/en.ts: repaired ${enChanged} mojibake values`)
      if (WRITE) writeFileSync(join(ROOT, plugin, "i18n", "en.ts"), emit(enOut), "utf8")
    }

    const locales = corrupt.filter((file) => relative(ROOT, file).split("\\")[0] === plugin && !file.endsWith("en.ts"))
    for (const file of locales) {
      const rel = relative(ROOT, file)
      const res = await fetch(`${UPSTREAM}${rel.replaceAll("\\", "/")}`)
      const upstream = res.ok ? parseCatalog(await res.text()) : {}
      if (!Object.keys(upstream).length) {
        report.push(`${rel}: no usable upstream catalog — skipped`)
        continue
      }
      const mod = await import(file)
      const forkObj = mod.default as Record<string, string>
      const entries = Object.entries(forkObj).map(([k, v]) => {
        if (!dirty(v)) return [k, v] as [string, string]
        const up = upstream[k]
        if (up !== undefined) return [k, brand(plugin, forkEn[k] ?? "", up)] as [string, string]
        const en = forkEn[k]
        if (en !== undefined && !dirty(en)) return [k, en] as [string, string] // English fallback
        return [k, v] as [string, string] // unresolved
      })
      const unresolved = entries.filter(([k, v]) => v === forkObj[k] && dirty(v)).map(([k]) => k)
      if (unresolved.length) report.push(`${rel}: UNRESOLVED ${unresolved.length}: ${unresolved.slice(0, 5).join(", ")}`)
      if (WRITE) writeFileSync(file, emit(entries), "utf8")
      recovered++
    }
  }

  console.log(`locale files ${WRITE ? "recovered" : "recoverable (dry run)"}: ${recovered}`)
  console.log(report.join("\n"))
  if (!WRITE) console.log("(dry run — pass --write to apply)")
}

function emit(entries: Array<[string, string]>) {
  return `export default {\n${entries.map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join("\n")}\n}\n`
}

await main()
