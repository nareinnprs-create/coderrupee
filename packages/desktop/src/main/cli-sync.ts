import { copyFile, mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises"
import { basename, dirname, join } from "node:path"

export const CLI_VERSION_FILE = "coderrupee-cli.version"
export const INSTALLED_CLI_VERSION_FILE = "coderrupee.version"

export function cliVersionPath(cliPath: string) {
  return join(dirname(cliPath), CLI_VERSION_FILE)
}

export function shimExecutableName(cliPath: string) {
  return basename(cliPath).replace(/^coderrupee-cli/, "coderrupee")
}

export async function readCliVersion(cliPath: string) {
  const raw = await readFile(cliVersionPath(cliPath), "utf8").catch(() => undefined)
  const version = raw?.trim()
  if (version) return version
  const info = await stat(cliPath).catch(() => undefined)
  return info?.isFile() ? `${info.size}:${Math.trunc(info.mtimeMs)}` : undefined
}

/** Refresh the userData PATH shim whenever the bundled CLI version or size differs from the installed copy. */
export async function syncBundledCli(input: { cliPath: string; binDir: string; shimName?: string }) {
  const source = await stat(input.cliPath).catch(() => undefined)
  if (!source?.isFile()) return undefined

  const version = await readCliVersion(input.cliPath)
  const shim = join(input.binDir, input.shimName ?? shimExecutableName(input.cliPath))
  const versionFile = join(input.binDir, INSTALLED_CLI_VERSION_FILE)
  const installed = await stat(shim).catch(() => undefined)
  const installedVersion = (await readFile(versionFile, "utf8").catch(() => "")).trim()
  if (installed?.isFile() && installed.size === source.size && installedVersion === version) {
    return { path: shim, updated: false, version }
  }

  await mkdir(input.binDir, { recursive: true })
  const temp = `${shim}.${process.pid}.tmp`
  await copyFile(input.cliPath, temp)
  await rm(shim, { force: true })
  await rename(temp, shim).catch(async (error) => {
    await rm(temp, { force: true })
    throw error
  })
  if (version) await writeFile(versionFile, `${version}\n`, "utf8")
  return { path: shim, updated: true, version }
}
