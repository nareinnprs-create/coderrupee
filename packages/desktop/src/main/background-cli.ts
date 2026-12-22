import { execFile } from "node:child_process"
import { existsSync } from "node:fs"
import { chmod, copyFile, mkdir, rename, rm, stat } from "node:fs/promises"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { promisify } from "node:util"
import { app } from "electron"

const execFileAsync = promisify(execFile)
const moduleDir = dirname(fileURLToPath(import.meta.url))
// Rollup may place this module in out/main/chunks; normalize to out/main so relative asset paths resolve.
const root = existsSync(join(moduleDir, "../../resources")) ? moduleDir : dirname(moduleDir)
const stateHome = process.env.XDG_STATE_HOME
const desktopStateNames = ["ai.coderrupee.desktop.dev", "ai.coderrupee.desktop.beta", "ai.coderrupee.desktop"]

type Logger = {
  log(message: string, meta?: Record<string, unknown>): void
  error(message: string, meta?: Record<string, unknown>): void
}

function bundledCliPath() {
  return app.isPackaged
    ? join(process.resourcesPath, executableName())
    : join(root, "../../resources", executableName())
}

export async function startBackgroundCli(logger: Logger, shellStateHome?: string) {
  const bundled = bundledCliPath()
  logger.log("v2 CLI executable resolved", { bundled, packaged: app.isPackaged })
  const version = await run(bundled, ["--version"], logger)
  const binary = app.isPackaged ? await installCli(bundled, version, logger) : bundled

  const candidates = [
    ...new Set([stateHome, shellStateHome, ...desktopStateNames.map((name) => join(app.getPath("appData"), name))]),
  ].filter((candidate) => candidate === undefined || existsSync(candidate))
  const discovered = await Promise.all(
    candidates.map(async (candidate) => ({
      stateHome: candidate,
      url: serviceUrl(await run(binary, ["service", "status"], logger, { stateHome: candidate })),
    })),
  )
  const found = discovered.find((candidate) => candidate.url !== undefined)
  logger.log("v2 CLI background instance checked", {
    detected: Boolean(found),
    ...endpoint(found?.url),
  })

  const daemonStateHome = found?.stateHome ?? stateHome
  const url = await run(binary, ["service", "start"], logger, { stateHome: daemonStateHome })
  const password = await run(binary, ["service", "get", "password"], logger, {
    redact: true,
    stateHome: daemonStateHome,
  })
  logger.log("v2 CLI background service ready", {
    existing: Boolean(found),
    username: "coderrupee",
    ...endpoint(url),
  })
  return {
    url,
    username: "coderrupee",
    password,
    isRunning: async () => {
      try {
        return (
          serviceUrl(await run(binary, ["service", "status"], logger, { stateHome: daemonStateHome })) !== undefined
        )
      } catch {
        return false
      }
    },
    stop: () => run(binary, ["service", "stop"], logger, { stateHome: daemonStateHome }).then(() => undefined),
  }
}

async function installCli(source: string, version: string, logger: Logger) {
  const directory = join(app.getPath("userData"), "cli", version.replace(/[^a-zA-Z0-9._-]/g, "-"))
  const destination = join(directory, executableName())
  const existing = await stat(destination).catch(() => undefined)
  const sourceInfo = await stat(source)
  if (existing?.isFile() && existing.size === sourceInfo.size) {
    logger.log("v2 CLI staged executable reused", { path: destination, version })
    return destination
  }

  await mkdir(directory, { recursive: true })
  const temp = destination + `.${process.pid}.tmp`
  await copyFile(source, temp)
  if (process.platform !== "win32") await chmod(temp, 0o755)
  await rm(destination, { force: true })
  await rename(temp, destination).catch(async (error) => {
    await rm(temp, { force: true })
    throw error
  })
  logger.log("v2 CLI executable staged", { source, path: destination, version })
  return destination
}

/** Resolves the bundled CLI, stages it into userData, and returns the installed path. */
export async function installCliStaged(logger: Logger) {
  const bundled = bundledCliPath()
  const version = await run(bundled, ["--version"], logger)
  return installCli(bundled, version, logger)
}

async function run(
  binary: string,
  args: string[],
  logger: Logger,
  options: { redact?: boolean; stateHome?: string } = {},
) {
  logger.log("v2 CLI command started", { binary, args })
  const env = { ...process.env }
  if (options.stateHome === undefined) delete env.XDG_STATE_HOME
  else env.XDG_STATE_HOME = options.stateHome
  return execFileAsync(binary, args, { env, windowsHide: true }).then(
    (result) => {
      const stdout = result.stdout.trim()
      const stderr = result.stderr.trim()
      logger.log("v2 CLI command completed", { args, stdout: options.redact ? "[redacted]" : stdout, stderr })
      return stdout
    },
    (error: unknown) => {
      const output = error as { stdout?: string; stderr?: string }
      logger.error("v2 CLI command failed", {
        args,
        error: error instanceof Error ? error.message : String(error),
        stdout: options.redact && output.stdout ? "[redacted]" : (output.stdout?.trim() ?? ""),
        stderr: output.stderr?.trim() ?? "",
      })
      throw error
    },
  )
}

function serviceUrl(status: string) {
  if (URL.canParse(status)) return status
  if (!status.startsWith("running ")) return
  const url = status.slice("running ".length).trim()
  return URL.canParse(url) ? url : undefined
}

function endpoint(url: string | undefined) {
  if (!url || !URL.canParse(url)) return {}
  const parsed = new URL(url)
  return { url, hostname: parsed.hostname, port: parsed.port }
}

export function executableName() {
  return process.platform === "win32" ? "coderrupee-cli.exe" : "coderrupee-cli"
}
