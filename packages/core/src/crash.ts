export * as Crash from "./crash"

import { homedir } from "node:os"

export interface Report {
  readonly kind: string
  readonly message: string
  readonly stack?: string
  readonly at: string
  readonly app_version: string
  readonly platform: string
}

export function describe(kind: string, error: unknown, appVersion: string): Report {
  return {
    kind,
    message: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack : undefined,
    at: new Date().toISOString(),
    app_version: appVersion,
    platform: process.platform,
  }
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

export async function upload(report: Report) {
  const token = process.env.CODERRUPEE_SERVICE_TOKEN
  if (!token) return

  // Same self-declared attribution as the rest of the control API: the token gates, the label attributes.
  const owner = process.env.CODERRUPEE_OWNER ?? process.env.EMAIL
  const base = process.env.CODERRUPEE_API_URL ?? "https://coderrupee.opraiz.com"
  const response = await fetch(`${base}/api/crash`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: redact(JSON.stringify(owner ? { ...report, owner } : report)),
    signal: AbortSignal.timeout(5000),
  })
  if (!response.ok) throw new Error(`crash upload failed: ${response.status}`)
}
