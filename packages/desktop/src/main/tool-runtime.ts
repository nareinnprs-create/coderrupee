import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import { chmod, copyFile, mkdir, mkdtemp, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

/**
 * Tool Runtime Manager: keeps the bundled tools (rtk, the skill bundles, and any future tool the
 * manifest names) current without ever breaking a machine. Every install is verify -> swap ->
 * health check -> keep the previous copy for rollback.
 */

export type ToolPolicy = "auto" | "notify" | "pinned"
export type ToolKind = "binary" | "skills"

export type ManifestTool = {
  name: string
  kind: ToolKind
  version: string
  sha256: string
  url: string
}

export type ToolManifest = { version: number; tools: ManifestTool[] }

export function parseManifest(value: unknown): ToolManifest | undefined {
  if (!value || typeof value !== "object") return
  const manifest = value as { version?: unknown; tools?: unknown }
  if (typeof manifest.version !== "number" || !Array.isArray(manifest.tools)) return

  const tools: ManifestTool[] = []
  for (const entry of manifest.tools) {
    if (!entry || typeof entry !== "object") continue
    const tool = entry as Record<string, unknown>
    if (typeof tool.name !== "string" || !tool.name) continue
    if (tool.kind !== "binary" && tool.kind !== "skills") continue
    if (typeof tool.version !== "string" || !tool.version) continue
    if (typeof tool.sha256 !== "string" || !/^[a-f0-9]{64}$/i.test(tool.sha256)) continue
    if (typeof tool.url !== "string" || !/^https:\/\//.test(tool.url)) continue
    tools.push({
      name: tool.name,
      kind: tool.kind,
      version: tool.version,
      sha256: tool.sha256.toLowerCase(),
      url: tool.url,
    })
  }

  return { version: manifest.version, tools }
}

/** Compares versions semver-style: numeric core, then a prerelease sorts below its release. */
export function compareVersions(a: string, b: string) {
  const parse = (value: string) => {
    const [core = "", ...rest] = value.replace(/^v/, "").split("-")
    return { core: core.split("."), pre: rest.join("-") }
  }
  const left = parse(a)
  const right = parse(b)

  for (let index = 0; index < Math.max(left.core.length, right.core.length); index++) {
    const one = left.core[index] ?? "0"
    const two = right.core[index] ?? "0"
    const oneNumber = Number(one)
    const twoNumber = Number(two)
    if (!Number.isNaN(oneNumber) && !Number.isNaN(twoNumber)) {
      if (oneNumber !== twoNumber) return oneNumber < twoNumber ? -1 : 1
      continue
    }
    if (one !== two) return one < two ? -1 : 1
  }

  if (left.pre === right.pre) return 0
  if (!left.pre) return 1
  if (!right.pre) return -1

  const one = left.pre.split(".")
  const two = right.pre.split(".")
  for (let index = 0; index < Math.max(one.length, two.length); index++) {
    const a1 = one[index] ?? "0"
    const b1 = two[index] ?? "0"
    const a1Number = Number(a1)
    const b1Number = Number(b1)
    if (!Number.isNaN(a1Number) && !Number.isNaN(b1Number)) {
      if (a1Number !== b1Number) return a1Number < b1Number ? -1 : 1
      continue
    }
    if (a1 !== b1) return a1 < b1 ? -1 : 1
  }
  return 0
}

/** `pinned` wins over everything; an update only runs on `auto`, and only when the manifest is newer. */
export function selectUpdate(input: {
  policy: ToolPolicy
  installed?: string
  available: string
}): "install" | "notify" | "none" {
  if (input.policy === "pinned") return "none"
  if (input.installed === undefined) return input.policy === "auto" ? "install" : "notify"
  if (compareVersions(input.available, input.installed) <= 0) return "none"
  return input.policy === "auto" ? "install" : "notify"
}

export function sha256(data: Uint8Array) {
  return createHash("sha256").update(data).digest("hex")
}

export type InstallInput = {
  /** Directory the tool lives in, e.g. the app's `resources/`. */
  root: string
  tool: ManifestTool
  /** Injected for tests. */
  download: (url: string) => Promise<Uint8Array>
  /** Runs the staged binary and reports its version; omitted for `skills` tools. */
  healthCheck?: (path: string) => Promise<string>
}

export type InstallResult =
  | { status: "installed"; version: string; previous?: string }
  | { status: "rejected"; reason: string }

export function toolPath(root: string, tool: Pick<ManifestTool, "name" | "kind">) {
  return join(root, tool.kind === "binary" ? "tools" : "skills", tool.name)
}

/**
 * Downloads into a temp directory, verifies the hash, stages the payload beside the installed copy,
 * runs the health check, then swaps it in. A rejected or failing update leaves the install untouched.
 * The previous copy is kept at `<target>.previous` for rollback.
 */
export async function installTool(input: InstallInput): Promise<InstallResult> {
  const target = toolPath(input.root, input.tool)
  const parent = join(target, "..")
  const staging = await mkdtemp(join(tmpdir(), `coderrupee-tool-${input.tool.name}-`))
  let staged: string | undefined

  try {
    const data = await input.download(input.tool.url)
    if (sha256(data) !== input.tool.sha256) return { status: "rejected", reason: "checksum mismatch" }

    const archive = join(staging, input.tool.name)
    await writeFile(archive, data)
    await mkdir(parent, { recursive: true })

    if (input.tool.kind === "binary") {
      // Stage beside the target so the swap is a same-filesystem rename, which is atomic.
      staged = join(parent, `.${input.tool.name}.new`)
      await copyFile(archive, staged)
      if (process.platform !== "win32") await chmod(staged, 0o755)
    } else {
      const unpack = join(staging, "unpacked")
      await mkdir(unpack, { recursive: true })
      const extracted = spawnSync("tar", ["-xzf", archive, "-C", unpack])
      if (extracted.status !== 0) return { status: "rejected", reason: "archive could not be extracted" }
      const [root] = await readdir(unpack)
      if (!root) return { status: "rejected", reason: "archive was empty" }
      staged = join(unpack, root)
    }

    if (input.healthCheck) {
      const reported = await input.healthCheck(staged).catch(() => undefined)
      if (reported === undefined) return { status: "rejected", reason: "health check failed" }
      if (reported.trim() && !reported.includes(input.tool.version)) {
        return { status: "rejected", reason: `health check reported ${reported.trim()}` }
      }
    }

    const hadPrevious = await stat(target).then(
      () => true,
      () => false,
    )
    if (hadPrevious) {
      await rm(`${target}.previous`, { recursive: true, force: true })
      await rename(target, `${target}.previous`)
    }
    await rename(staged, target)
    staged = undefined
    await writeFile(`${target}.version`, input.tool.version)
    return { status: "installed", version: input.tool.version, previous: hadPrevious ? `${target}.previous` : undefined }
  } finally {
    if (staged) await rm(staged, { recursive: true, force: true }).catch(() => undefined)
    await rm(staging, { recursive: true, force: true }).catch(() => undefined)
  }
}

/** Puts the kept copy back after a bad update, then drops the rollback copy. */
export async function rollbackTool(root: string, tool: Pick<ManifestTool, "name" | "kind">) {
  const target = toolPath(root, tool)
  const previous = `${target}.previous`
  const exists = await stat(previous).then(
    () => true,
    () => false,
  )
  if (!exists) return false
  await rm(target, { recursive: true, force: true })
  await rename(previous, target)
  return true
}

/** The version a previous install recorded, or undefined when the tool is not installed. */
export async function readInstalledVersion(root: string, tool: Pick<ManifestTool, "name" | "kind">) {
  const file = `${toolPath(root, tool)}.version`
  const value = await readFile(file, "utf8").catch(() => undefined)
  return value?.trim() || undefined
}