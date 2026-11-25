import { mkdirSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"

export interface Report {
  readonly kind: string
  readonly message: string
  readonly stack?: string
  readonly at: string
  readonly app_version: string
  readonly platform: string
}

/**
 * Crash text is redacted before it leaves the machine: home paths become `~`,
 * anything that looks like `.env` or `env` output is blanked, and secret-bearing
 * environment values are replaced by name.
 */
export function redact(text: string, input: { home?: string; env?: Record<string, string | undefined> } = {}) {
  const env = input.env ?? process.env
  const withSecrets = Object.entries(env)
    .filter((entry): entry is [string, string] => Boolean(entry[1]) && entry[1]!.length >= 8)
    .filter(([key]) => /TOKEN|SECRET|PASSWORD|KEY|AUTH|CREDENTIAL/i.test(key))
    .reduce((result, [key, value]) => result.split(value).join(`<redacted:${key}>`), text)

  const home = input.home ?? homedir()
  const withoutHome = withSecrets.split(home).join("~").split(home.replace(/\\/g, "/")).join("~")
  return stripAssignments(stripHomePaths(withoutHome))
}

// A line shaped like `NAME=value` is env output or .env content, never a stack frame.
function stripAssignments(text: string) {
  return text.replace(/^(\s*(?:export\s+)?[A-Za-z_][A-Za-z0-9_]*\s*=).*$/gm, "$1<redacted>")
}

// Covers crash text from another account on the same machine, not just the current user.
function stripHomePaths(text: string) {
  return text
    .replace(/([A-Za-z]:\\Users\\)[^\\\s"']+/g, "$1~")
    .replace(/(\/home\/)[^/\s"']+/g, "$1~")
    .replace(/(\/Users\/)[^/\s"']+/g, "$1~")
}

export async function upload(report: string) {
  const token = process.env.CODERRUPEE_SERVICE_TOKEN
  if (!token) return

  const base = process.env.CODERRUPEE_API_URL ?? "https://coderrupee.opraiz.com"
  const response = await fetch(`${base}/api/crash`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: report,
    signal: AbortSignal.timeout(5000),
  })
  if (!response.ok) throw new Error(`crash upload failed: ${response.status}`)
}

/**
 * Writes a local report for every crash and uploads it only when the user opted in.
 * An uncaught exception still exits the process, after the upload has had a bounded chance.
 */
export function installCrashHandlers(input: {
  dir: string
  version: string
  enabled: () => boolean
  write?: (message: string, extra?: unknown) => void
}) {
  const capture = async (kind: string, error: unknown) => {
    const report: Report = {
      kind,
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      at: new Date().toISOString(),
      app_version: input.version,
      platform: process.platform,
    }
    const text = redact(JSON.stringify(report))
    const file = join(input.dir, `crash-${Date.now()}.json`)

    mkdirSync(input.dir, { recursive: true })
    writeFileSync(file, text)
    input.write?.(`${kind} report written`, { file })

    if (!input.enabled()) return
    await upload(text).catch((uploadError) => input.write?.("crash upload failed", { error: uploadError }))
  }

  process.on("uncaughtException", (error) => {
    void capture("uncaughtException", error).finally(() => process.exit(1))
  })
  process.on("unhandledRejection", (reason) => {
    void capture("unhandledRejection", reason)
  })
}
