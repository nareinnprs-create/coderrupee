export * as MigrationCredentials from "./credentials"

import fs from "node:fs/promises"
import path from "node:path"
import {
  emptySection,
  finalizeSection,
  isRecord,
  readJsonFile,
  type SectionReport,
} from "./util"

const UPSTREAM_ACCOUNT_PROVIDERS = new Set(["opencode"])

export type CredentialEntry = Record<string, unknown> & { type: string }

function credentialSignature(value: Record<string, unknown>) {
  const fields = ["type", "key", "refresh", "access", "expires", "accountId", "enterpriseUrl", "token", "metadata"]
  return JSON.stringify(fields.map((field) => value[field] ?? null))
}

function sameCredential(existing: unknown, incoming: Record<string, unknown>) {
  if (!isRecord(existing)) return false
  return credentialSignature(existing) === credentialSignature(incoming)
}

function validCredential(value: unknown): value is CredentialEntry {
  if (!isRecord(value) || typeof value.type !== "string") return false
  if (value.type === "api") return typeof value.key === "string"
  if (value.type === "oauth") {
    return typeof value.refresh === "string" && typeof value.access === "string" && typeof value.expires === "number"
  }
  if (value.type === "wellknown") return typeof value.key === "string" && typeof value.token === "string"
  return false
}

export type CredentialMigrationInput = {
  authDirs: string[]
  existing: Record<string, unknown>
  write: (providerID: string, info: CredentialEntry) => Promise<void>
  dryRun: boolean
  force: boolean
  confirmed: boolean
}

async function findAuthFile(dirs: string[]) {
  for (const name of ["auth.json", "auth.json.migrated", "credentials.json"]) {
    for (const dir of dirs) {
      const file = path.join(dir, name)
      const ok = await fs
        .stat(file)
        .then((info) => info.isFile())
        .catch(() => false)
      if (ok) return file
    }
  }
  return undefined
}

/**
 * Imports provider credentials from OpenCode's auth.json into CoderRupee's
 * Auth service (which keeps them in the OS keyring when available). Values are
 * never written to the report or logs; callers must opt in explicitly.
 */
export async function migrateCredentials(input: CredentialMigrationInput): Promise<SectionReport> {
  const report = emptySection("auth", "skipped")
  const authFile = await findAuthFile(input.authDirs)
  if (!authFile) {
    report.notes.push("no OpenCode auth.json found")
    return finalizeSection(report, input.dryRun)
  }
  if (!input.confirmed) {
    report.skipped++
    report.items.push({
      name: path.basename(authFile),
      status: "skipped",
      detail: "credentials migration requires explicit --auth --yes or interactive confirmation",
    })
    return finalizeSection(report, input.dryRun)
  }

  let raw: unknown
  try {
    raw = await readJsonFile(authFile)
  } catch (error) {
    report.failed++
    report.items.push({
      name: path.basename(authFile),
      status: "failed",
      detail: error instanceof Error ? error.message : String(error),
    })
    report.status = "failed"
    return report
  }
  if (!isRecord(raw)) {
    report.failed++
    report.items.push({ name: path.basename(authFile), status: "failed", detail: "expected a JSON object" })
    report.status = "failed"
    return report
  }
  const entries = isRecord(raw.credentials) ? raw.credentials : raw

  for (const providerID of Object.keys(entries).sort()) {
    const value = entries[providerID]
    if (UPSTREAM_ACCOUNT_PROVIDERS.has(providerID.toLowerCase())) {
      report.skipped++
      report.items.push({ name: providerID, status: "skipped", detail: "upstream account provider" })
      continue
    }
    if (!validCredential(value)) {
      report.failed++
      report.items.push({ name: providerID, status: "failed", detail: "unsupported credential shape" })
      continue
    }
    const existing = input.existing[providerID]
    if (existing !== undefined) {
      if (sameCredential(existing, value)) {
        report.skipped++
        report.items.push({ name: providerID, status: "skipped", detail: "already present" })
        continue
      }
      if (!input.force) {
        report.skipped++
        report.items.push({ name: providerID, status: "skipped", detail: "existing credential kept (use --force to replace)" })
        continue
      }
    }
    if (input.dryRun) {
      report.imported++
      report.items.push({ name: providerID, status: "dry-run", detail: "would import credential" })
      continue
    }
    try {
      await input.write(providerID, value)
      report.imported++
      report.items.push({ name: providerID, status: "imported" })
    } catch {
      report.failed++
      report.items.push({
        name: providerID,
        status: "failed",
        detail: "failed to store credential",
      })
    }
  }

  report.status = report.failed > 0 ? "failed" : report.imported > 0 ? "imported" : "skipped"
  return finalizeSection(report, input.dryRun)
}
