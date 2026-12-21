import { existsSync } from "node:fs"
import { chmod, mkdir, readFile, writeFile } from "node:fs/promises"
import { homedir } from "node:os"
import { join } from "node:path"

export const PATH_SHIM_MARKER = "# coderrupee cli shim"

type Logger = {
  log(message: string, meta?: Record<string, unknown>): void
  error(message: string, meta?: Record<string, unknown>): void
}

export type CliShimResult = { ok: true; path: string } | { ok: false; error: string }

export function cliShimDir(userData: string) {
  return join(userData, "bin")
}

export function windowsShimContent(exePath: string) {
  return `@echo off\r\n"${exePath}" %*\r\n`
}

export function unixShimContent(exePath: string) {
  return `#!/bin/sh\nexec "${exePath}" "$@"\n`
}

export function mergePathEntry(
  current: string | undefined,
  entry: string,
  options?: { delimiter?: string; caseInsensitive?: boolean },
) {
  const delimiter = options?.delimiter ?? ";"
  const caseInsensitive = options?.caseInsensitive ?? true
  const normalize = (value: string) => (caseInsensitive ? value.toLowerCase() : value)
  const entries = (current ?? "")
    .split(delimiter)
    .map((value) => value.trim())
    .filter(Boolean)
  const target = entry.trim()
  if (entries.some((value) => normalize(value) === normalize(target))) return entries.join(delimiter)
  return [...entries, target].join(delimiter)
}

export function shellPathExportLine(dir: string) {
  const escaped = dir.replace(/(["\\$`])/g, "\\$1")
  return `export PATH="${escaped}:$PATH" ${PATH_SHIM_MARKER}`
}

export function mergeShellPath(content: string, dir: string) {
  const line = shellPathExportLine(dir)
  const marker = PATH_SHIM_MARKER.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const pattern = new RegExp(`^.*${marker}.*$`, "m")
  if (pattern.test(content)) return content.replace(pattern, line)
  if (!content) return `${line}\n`
  return `${content.endsWith("\n") ? content : `${content}\n`}${line}\n`
}

export function parseRegQueryPath(output: string) {
  for (const raw of output.split(/\r?\n/)) {
    const match = raw.match(/^\s*Path\s+REG_(?:EXPAND_)?SZ(?:\s+(.*))?$/i)
    if (match) return match[1]?.trim() ?? ""
  }
  return undefined
}

export async function getCliShimPath() {
  const { app } = await import("electron")
  return cliShimDir(app.getPath("userData"))
}

export async function installCliShim(logger: Logger): Promise<CliShimResult> {
  try {
    const { app } = await import("electron")
    const { installCliStaged } = await import("./background-cli")
    const exe = await installCliStaged(logger)
    const dir = cliShimDir(app.getPath("userData"))
    await mkdir(dir, { recursive: true })
    if (process.platform === "win32") {
      const shim = join(dir, "coderrupee.cmd")
      await writeFile(shim, windowsShimContent(exe), "utf8")
      await addWindowsPath(dir, logger)
      return { ok: true, path: shim }
    }
    const shim = join(dir, "coderrupee")
    await writeFile(shim, unixShimContent(exe), "utf8")
    await chmod(shim, 0o755)
    await addUnixPath(dir)
    return { ok: true, path: shim }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    logger.error("cli shim install failed", { error: message })
    return { ok: false, error: message }
  }
}

async function addWindowsPath(dir: string, logger: Logger) {
  const { execFile } = await import("node:child_process")
  const { promisify } = await import("node:util")
  const execFileAsync = promisify(execFile)
  const current = await execFileAsync("reg.exe", ["query", "HKCU\\Environment", "/v", "Path"], {
    windowsHide: true,
  }).then(
    (result) => parseRegQueryPath(result.stdout),
    () => undefined,
  )
  const merged = mergePathEntry(current, dir, { delimiter: ";", caseInsensitive: true })
  if (merged === (current ?? "")) return
  await execFileAsync(
    "reg.exe",
    ["add", "HKCU\\Environment", "/v", "Path", "/t", "REG_EXPAND_SZ", "/d", merged, "/f"],
    { windowsHide: true },
  )
  logger.log("cli shim added to user PATH", { dir })
}

async function addUnixPath(dir: string) {
  const home = homedir()
  const rcFile =
    process.platform === "darwin"
      ? join(home, ".zshrc")
      : existsSync(join(home, ".bashrc"))
        ? join(home, ".bashrc")
        : join(home, ".profile")
  const current = await readFile(rcFile, "utf8").catch(() => "")
  const next = mergeShellPath(current, dir)
  if (next !== current) await writeFile(rcFile, next, "utf8")
}
