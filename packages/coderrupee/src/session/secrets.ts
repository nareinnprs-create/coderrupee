export * as SessionSecrets from "./secrets"

import { createHash } from "crypto"
import fs from "fs/promises"
import path from "path"
import { Global } from "@coderrupee/core/global"

export type Finding = {
  type: SecretType
  value: string
}

export type SecretType =
  | "openai-key"
  | "anthropic-key"
  | "google-api-key"
  | "github-token"
  | "aws-access-key"
  | "slack-token"
  | "gitlab-token"
  | "bearer-token"
  | "private-key"

type Rule = {
  type: SecretType
  pattern: RegExp
}

// Token shapes only: prefixed vendor keys and credential headers. Deliberately no
// generic password/assignment heuristics — those redact far too much ordinary text.
const RULES: Rule[] = [
  // Specific vendor prefixes first: `sk-ant-…` must classify before the generic `sk-…`.
  { type: "anthropic-key", pattern: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/g },
  { type: "openai-key", pattern: /\bsk-[A-Za-z0-9_-]{20,}\b/g },
  { type: "google-api-key", pattern: /\bAIza[0-9A-Za-z_-]{30,}\b/g },
  { type: "github-token", pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b/g },
  { type: "github-token", pattern: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g },
  { type: "aws-access-key", pattern: /\bAKIA[0-9A-Z]{16}\b/g },
  { type: "slack-token", pattern: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/g },
  { type: "gitlab-token", pattern: /\bglpat-[A-Za-z0-9_-]{15,}\b/g },
  { type: "bearer-token", pattern: /\bBearer\s+[A-Za-z0-9._~+/=-]{20,}(?=[\s.,;)\]}]|$)/g },
  { type: "private-key", pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
]

// One alternation so matches are found left-to-right in a single pass; earlier
// alternatives win at the same position, keeping `sk-ant-…` ahead of the generic `sk-…`.
const COMBINED = new RegExp(RULES.map((rule) => `(${rule.pattern.source})`).join("|"), "g")

// The first defined capture group that participated names the match. Rule patterns
// use non-capturing groups only, so group order matches RULES order.
function typeFor(match: RegExpExecArray): SecretType | undefined {
  const group = match.slice(1).findIndex((value) => value !== undefined)
  return RULES[group]?.type
}

export function scan(text: string): Finding[] {
  const findings: Finding[] = []
  for (const match of text.matchAll(COMBINED)) {
    const type = typeFor(match)
    if (!type) continue
    const value = match[0].trim()
    if (findings.some((finding) => finding.value === value)) continue
    findings.push({ type, value })
  }
  return findings
}

export function redact(text: string): { text: string; findings: Finding[] } {
  const findings: Finding[] = []
  const redacted = text.replace(COMBINED, (match, ...rest) => {
    const type = typeFor([match, ...rest.slice(0, -2)] as unknown as RegExpExecArray)
    if (!type) return match
    findings.push({ type, value: match.trim() })
    return `[REDACTED ${type}]`
  })
  return { text: redacted, findings }
}

export function digest(value: string) {
  return createHash("sha256").update(value).digest("hex").slice(0, 16)
}

const storeDir = () => path.join(Global.Path.data, "secrets")

/** Appends the original values to the local secret store, keyed by digest. */
export async function store(findings: Finding[], sessionID: string) {
  if (findings.length === 0) return
  const file = path.join(storeDir(), "store.json")
  await fs.mkdir(storeDir(), { recursive: true })
  let existing: Record<string, unknown> = {}
  try {
    existing = JSON.parse(await fs.readFile(file, "utf8"))
  } catch {}
  for (const finding of findings) {
    const key = digest(finding.value)
    existing[key] ??= { type: finding.type, value: finding.value, firstSeen: Date.now(), sessions: [] }
    const entry = existing[key] as { sessions: string[] }
    if (!entry.sessions.includes(sessionID)) entry.sessions.push(sessionID)
  }
  await fs.writeFile(file, JSON.stringify(existing, null, 2))
}

/** Appends one audit line per blocked leak; the log never contains the secret itself. */
export async function audit(findings: Finding[], sessionID: string) {
  if (findings.length === 0) return
  await fs.mkdir(storeDir(), { recursive: true })
  const lines = findings.map((finding) =>
    JSON.stringify({ time: Date.now(), sessionID, type: finding.type, digest: digest(finding.value) }),
  )
  await fs.appendFile(path.join(storeDir(), "audit.jsonl"), lines.join("\n") + "\n")
}
