import { createHash, timingSafeEqual } from "node:crypto"
import { createWriteStream } from "node:fs"
import { appendFile, copyFile, mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises"
import { basename, dirname, join } from "node:path"
import { Readable } from "node:stream"
import type { ReadableStream } from "node:stream/web"
import { pipeline } from "node:stream/promises"
import { isNewerVersion } from "./version"

export type UpdateStrategy = "installer" | "swap" | "manual"

export type UpdateMarker = {
  targetVersion: string
  previousVersion: string
  strategy: UpdateStrategy
  state: "staged" | "applying"
  stagedPath?: string
  targetPath?: string
  backupPath?: string
  startedAt: string
}

export type ApplyLogEntry = {
  at: string
  event: string
  [key: string]: unknown
}

export type ParsedDigest = {
  algorithm: "sha256" | "sha512"
  encoding: "hex" | "base64"
  value: string
}

export type ReconcileResult =
  | { status: "none" }
  | { status: "applied"; version: string }
  | { status: "rolled-back"; restored: boolean }
  | { status: "discarded" }

export function updatePaths(userDataPath: string) {
  const root = join(userDataPath, "updates")
  return {
    root,
    staging: join(root, "staging"),
    marker: join(root, "pending.json"),
    log: join(root, "apply.log"),
  }
}

export function parseDigest(input: unknown): ParsedDigest | undefined {
  if (typeof input !== "string") return undefined
  const trimmed = input.trim()
  if (!trimmed) return undefined

  const prefixed = trimmed.match(/^(sha256|sha512):(.+)$/i)
  if (prefixed) {
    const algorithm = prefixed[1].toLowerCase() as ParsedDigest["algorithm"]
    return classifyDigestValue(algorithm, prefixed[2].trim())
  }

  if (/^[0-9a-f]{64}$/i.test(trimmed)) return { algorithm: "sha256", encoding: "hex", value: trimmed.toLowerCase() }
  if (/^[0-9a-f]{128}$/i.test(trimmed)) return { algorithm: "sha512", encoding: "hex", value: trimmed.toLowerCase() }
  return classifyDigestValue("sha512", trimmed)
}

function classifyDigestValue(algorithm: ParsedDigest["algorithm"], value: string): ParsedDigest | undefined {
  const hexLength = algorithm === "sha256" ? 64 : 128
  if (new RegExp(`^[0-9a-f]{${hexLength}}$`, "i").test(value)) {
    return { algorithm, encoding: "hex", value: value.toLowerCase() }
  }
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return undefined
  const decoded = Buffer.from(value, "base64")
  if (decoded.length * 2 !== hexLength) return undefined
  return { algorithm, encoding: "base64", value }
}

export function verifyChecksum(data: Uint8Array | string, expected: unknown) {
  const digest = parseDigest(expected)
  if (!digest) return false
  const computed = createHash(digest.algorithm).update(data).digest(digest.encoding)
  const a = Buffer.from(computed, "utf8")
  const b = Buffer.from(digest.value, "utf8")
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function verifyFileChecksum(filePath: string, expected: unknown) {
  if (!parseDigest(expected)) return false
  return verifyChecksum(await readFile(filePath), expected)
}

export function safeAssetName(value: string) {
  const name = basename(value.trim())
  if (!name || name === "." || name === ".." || name !== value.trim() || /[\\/]/.test(name)) return undefined
  return name
}

export async function stageDownload(input: {
  url: string
  assetName: string
  stagingDir: string
  expectedDigest?: string
  expectedSize?: number
  fetchImpl?: typeof fetch
  onProgress?: (fraction: number) => void
}): Promise<string> {
  const assetName = safeAssetName(input.assetName)
  if (!assetName) throw new Error(`Invalid update asset name: ${input.assetName}`)

  await mkdir(input.stagingDir, { recursive: true })
  const finalPath = join(input.stagingDir, assetName)

  if (await reuseStaged(finalPath, input.expectedDigest, input.expectedSize)) return finalPath

  const fetchImpl = input.fetchImpl ?? fetch
  const response = await fetchImpl(input.url, { signal: AbortSignal.timeout(10 * 60_000) })
  if (!response.ok || !response.body) throw new Error(`Asset download responded ${response.status}`)

  const partPath = `${finalPath}.part`
  await rm(partPath, { force: true })
  try {
    const total = input.expectedSize ?? Number(response.headers.get("content-length")) ?? 0
    let received = 0
    const body = Readable.fromWeb(response.body as unknown as ReadableStream)
    body.on("data", (chunk: Buffer) => {
      received += chunk.length
      if (total > 0) input.onProgress?.(Math.min(1, received / total))
    })
    await pipeline(body, createWriteStream(partPath))

    const info = await stat(partPath)
    if (input.expectedSize !== undefined && info.size !== input.expectedSize) {
      throw new Error(`Update asset size mismatch: expected ${input.expectedSize}, got ${info.size}`)
    }
    if (input.expectedDigest && !(await verifyFileChecksum(partPath, input.expectedDigest))) {
      throw new Error(`Update asset checksum mismatch for ${assetName}`)
    }
    await rm(finalPath, { force: true })
    await rename(partPath, finalPath)
    return finalPath
  } catch (error) {
    await rm(partPath, { force: true })
    throw error
  }
}

async function reuseStaged(path: string, expectedDigest?: string, expectedSize?: number) {
  const info = await stat(path).catch(() => undefined)
  if (!info?.isFile()) return false
  if (expectedSize !== undefined && info.size !== expectedSize) return false
  if (expectedDigest) return verifyFileChecksum(path, expectedDigest)
  return false
}

export async function writeUpdateMarker(userDataPath: string, marker: UpdateMarker) {
  const paths = updatePaths(userDataPath)
  await mkdir(paths.root, { recursive: true })
  const temp = `${paths.marker}.tmp`
  await writeFile(temp, JSON.stringify(marker, null, 2))
  await rename(temp, paths.marker)
}

export async function readUpdateMarker(userDataPath: string): Promise<UpdateMarker | undefined> {
  const raw = await readFile(updatePaths(userDataPath).marker, "utf8").catch(() => undefined)
  if (!raw) return undefined
  try {
    const parsed = JSON.parse(raw) as Partial<UpdateMarker>
    if (
      typeof parsed.targetVersion !== "string" ||
      typeof parsed.previousVersion !== "string" ||
      (parsed.strategy !== "installer" && parsed.strategy !== "swap" && parsed.strategy !== "manual") ||
      (parsed.state !== "staged" && parsed.state !== "applying") ||
      typeof parsed.startedAt !== "string"
    ) {
      return undefined
    }
    return parsed as UpdateMarker
  } catch {
    return undefined
  }
}

export async function clearUpdateMarker(userDataPath: string) {
  await rm(updatePaths(userDataPath).marker, { force: true })
}

export async function appendApplyLog(userDataPath: string, entry: Omit<ApplyLogEntry, "at"> & { at?: string }) {
  const paths = updatePaths(userDataPath)
  await mkdir(paths.root, { recursive: true })
  await appendFile(paths.log, `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`)
}

export async function readApplyLog(userDataPath: string): Promise<ApplyLogEntry[]> {
  const raw = await readFile(updatePaths(userDataPath).log, "utf8").catch(() => "")
  return raw
    .split("\n")
    .filter(Boolean)
    .flatMap((line) => {
      try {
        return [JSON.parse(line) as ApplyLogEntry]
      } catch {
        return []
      }
    })
}

export async function beginUpdateApply(input: {
  userDataPath: string
  targetVersion: string
  previousVersion: string
  strategy: UpdateStrategy
  stagedPath?: string
  targetPath?: string
  backupPath?: string
}) {
  const marker: UpdateMarker = {
    targetVersion: input.targetVersion,
    previousVersion: input.previousVersion,
    strategy: input.strategy,
    state: "applying",
    stagedPath: input.stagedPath,
    targetPath: input.targetPath,
    backupPath: input.backupPath,
    startedAt: new Date().toISOString(),
  }
  await writeUpdateMarker(input.userDataPath, marker)
  await appendApplyLog(input.userDataPath, {
    event: "apply.started",
    from: input.previousVersion,
    to: input.targetVersion,
    strategy: input.strategy,
  })
  return marker
}

export async function reconcileUpdateTransaction(input: { userDataPath: string; currentVersion: string }) {
  const marker = await readUpdateMarker(input.userDataPath)
  if (!marker) return { status: "none" } satisfies ReconcileResult

  if (marker.targetVersion === input.currentVersion) {
    await appendApplyLog(input.userDataPath, {
      event: "apply.confirmed",
      from: marker.previousVersion,
      to: marker.targetVersion,
      strategy: marker.strategy,
    })
    if (marker.backupPath) await rm(marker.backupPath, { force: true })
    await clearUpdateMarker(input.userDataPath)
    return { status: "applied", version: input.currentVersion } satisfies ReconcileResult
  }

  if (marker.state === "staged" || !isNewerVersion(marker.targetVersion, input.currentVersion)) {
    await appendApplyLog(input.userDataPath, { event: "apply.discarded", to: marker.targetVersion })
    await clearUpdateMarker(input.userDataPath)
    return { status: "discarded" } satisfies ReconcileResult
  }

  // The process launched at the old version after an apply was started, so the
  // update never took effect. Restore the swap backup when there is one.
  const restored =
    marker.strategy === "swap" && marker.targetPath && marker.backupPath
      ? await restoreBackup({ targetPath: marker.targetPath, backupPath: marker.backupPath })
      : false
  await appendApplyLog(input.userDataPath, {
    event: "apply.rolledBack",
    from: marker.previousVersion,
    to: marker.targetVersion,
    strategy: marker.strategy,
    restored,
  })
  await clearUpdateMarker(input.userDataPath)
  return { status: "rolled-back", restored } satisfies ReconcileResult
}

// Replace targetPath with a copy of stagedPath, keeping the old target as
// backupPath so a failed launch can restore it.
export async function swapStagedFile(input: { stagedPath: string; targetPath: string; backupPath: string }) {
  await mkdir(dirname(input.targetPath), { recursive: true })
  const incoming = `${input.targetPath}.incoming`
  await copyFile(input.stagedPath, incoming)

  const existing = await stat(input.targetPath).catch(() => undefined)
  const hadTarget = Boolean(existing?.isFile())
  if (hadTarget) {
    await rm(input.backupPath, { force: true })
    await rename(input.targetPath, input.backupPath)
  }
  try {
    await rename(incoming, input.targetPath)
  } catch (error) {
    await rm(incoming, { force: true })
    if (hadTarget) await rename(input.backupPath, input.targetPath)
    throw error
  }
  return { hadTarget }
}

export async function restoreBackup(input: { targetPath: string; backupPath: string }) {
  const backup = await stat(input.backupPath).catch(() => undefined)
  if (!backup?.isFile()) return false
  const restored = `${input.targetPath}.restore`
  await mkdir(dirname(input.targetPath), { recursive: true })
  await copyFile(input.backupPath, restored)
  await rename(restored, input.targetPath)
  await rm(input.backupPath, { force: true })
  return true
}
