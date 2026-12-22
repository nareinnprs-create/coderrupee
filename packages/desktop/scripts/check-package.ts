import { closeSync, existsSync, openSync, readSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"

export function findSourceMaps(entries: string[]) {
  return entries.filter((entry) => entry.toLowerCase().endsWith(".map"))
}

/** Read the JSON header of an asar archive and return every file path inside it. */
export function listAsarEntries(asarPath: string) {
  const fd = openSync(asarPath, "r")
  try {
    const header = Buffer.alloc(16)
    readSync(fd, header, 0, 16, 0)
    if (header.readUInt32LE(0) !== 4) throw new Error(`Unsupported asar header in ${asarPath}`)
    const jsonLength = header.readUInt32LE(12)
    const json = Buffer.alloc(jsonLength)
    readSync(fd, json, 0, jsonLength, 16)
    const parsed = JSON.parse(json.toString("utf8")) as { files?: Record<string, unknown> }
    const entries: string[] = []
    const walk = (node: Record<string, unknown>, prefix: string) => {
      for (const [name, value] of Object.entries(node)) {
        if (!value || typeof value !== "object") continue
        const child = value as { files?: Record<string, unknown> }
        const entry = prefix ? `${prefix}/${name}` : name
        if (child.files) walk(child.files, entry)
        else entries.push(entry)
      }
    }
    if (parsed.files) walk(parsed.files, "")
    return entries
  } finally {
    closeSync(fd)
  }
}

export function checkPackagedAsar(asarPath: string) {
  const entries = listAsarEntries(asarPath)
  if (!entries.includes("out/main/index.js")) throw new Error(`${asarPath} is missing out/main/index.js`)
  const maps = findSourceMaps(entries)
  if (maps.length) {
    throw new Error(`${asarPath} ships ${maps.length} source map(s), e.g. ${maps.slice(0, 3).join(", ")}`)
  }
  return { entries: entries.length, maps: 0 }
}

export function packagedAsarPaths(distDir: string) {
  if (!existsSync(distDir)) return []
  return readdirSync(distDir)
    .filter((name) => name.endsWith("unpacked") || name === "mac" || name === "mac-arm64" || name === "mac-x64")
    .flatMap((name) => {
      const candidates = name.startsWith("mac")
        ? [join(distDir, name, "CoderRupee.app", "Contents", "Resources", "app.asar")]
        : [join(distDir, name, "resources", "app.asar")]
      return candidates.filter((candidate) => existsSync(candidate) && statSync(candidate).isFile())
    })
}

if (import.meta.main) {
  const distDir = join(import.meta.dir, "..", "dist")
  const asars = packagedAsarPaths(distDir)
  if (asars.length === 0) throw new Error(`No packaged app.asar found under ${distDir}`)
  for (const asar of asars) {
    const result = checkPackagedAsar(asar)
    console.log(`verified ${asar}: ${result.entries} files, no source maps`)
  }
}
