export * as MigrationPreferences from "./preferences"

import fs from "node:fs/promises"
import path from "node:path"
import { isDeepStrictEqual } from "node:util"
import {
  backupFile,
  emptySection,
  finalizeSection,
  isRecord,
  readJsoncFile,
  writeFileAtomic,
  writeJsonAtomic,
  type SectionReport,
} from "./util"

const KNOWN_KV_KEYS = new Set([
  "terminal_title_enabled",
  "paste_summary_enabled",
  "animations_enabled",
  "file_context_enabled",
  "diff_wrap_mode",
  "session_directory_filter_enabled",
  "thinking_mode",
  "thinking_visibility",
  "skipped_version",
  "theme_mode_lock",
  "theme_mode",
  "theme",
  "sidebar",
  "timestamps",
  "tool_details_visibility",
  "assistant_metadata_visibility",
  "scrollbar_visible",
  "generic_tool_output_visibility",
  "session_status_bar_visible",
  "session_verbosity",
  "share_consent",
  "tips_hidden",
  "dismissed_getting_started",
  "diff_view",
  "diff_show_file_tree",
  "diff_single_patch",
  "which_key_layout",
  "which_key_pending_preview",
])

const MAX_PROMPT_HISTORY = 50
const MAX_MODEL_ENTRIES = 50

type ModelRef = { providerID: string; modelID: string }

function normalizeModelRef(value: unknown): ModelRef | undefined {
  if (typeof value === "string") {
    const [providerID, ...rest] = value.split("/")
    const modelID = rest.join("/")
    return providerID && modelID ? { providerID, modelID } : undefined
  }
  if (!isRecord(value)) return undefined
  const providerID = value.providerID ?? value.provider
  const modelID = value.modelID ?? value.model
  if (typeof providerID !== "string" || typeof modelID !== "string") return undefined
  if (!providerID || !modelID) return undefined
  return { providerID, modelID }
}

function normalizeModelRefs(value: unknown): ModelRef[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const result: ModelRef[] = []
  for (const item of value) {
    const ref = normalizeModelRef(item)
    if (!ref) continue
    const key = `${ref.providerID}/${ref.modelID}`
    if (seen.has(key)) continue
    seen.add(key)
    result.push(ref)
    if (result.length >= MAX_MODEL_ENTRIES) break
  }
  return result
}

function normalizeVariants(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {}
  const result: Record<string, string> = {}
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === "string" && item.length > 0) result[key] = item
  }
  return result
}

function normalizePromptEntry(value: unknown): Record<string, unknown> | undefined {
  if (!isRecord(value) || typeof value.input !== "string") return undefined
  const entry: Record<string, unknown> = {
    input: value.input,
    parts: Array.isArray(value.parts) ? value.parts : [],
  }
  if (value.mode === "normal" || value.mode === "shell") entry.mode = value.mode
  return entry
}

function parsePromptHistory(text: string): Record<string, unknown>[] {
  const result: Record<string, unknown>[] = []
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue
    try {
      const entry = normalizePromptEntry(JSON.parse(line) as unknown)
      if (entry) result.push(entry)
    } catch {
      // A corrupt line is skipped, matching the TUI reader.
    }
  }
  return result
}

async function readIfExists(file: string) {
  return fs.readFile(file, "utf8").then(
    (text) => text,
    () => undefined,
  )
}

async function firstExisting(dirs: string[], name: string) {
  for (const dir of dirs) {
    const file = path.join(dir, name)
    const ok = await fs
      .stat(file)
      .then((info) => info.isFile())
      .catch(() => false)
    if (ok) return file
  }
  return undefined
}

function mergeKv(
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>,
  force: boolean,
  stats: { imported: number; skipped: number; conflicts: string[] },
) {
  const result: Record<string, unknown> = { ...existing }
  for (const [key, value] of Object.entries(incoming)) {
    if (!(key in result)) {
      result[key] = value
      stats.imported++
      continue
    }
    if (isDeepStrictEqual(result[key], value)) {
      stats.skipped++
      continue
    }
    if (force) {
      result[key] = value
      stats.imported++
      continue
    }
    stats.skipped++
    stats.conflicts.push(key)
  }
  return result
}

function mergeModelState(
  existing: Record<string, unknown>,
  incoming: { recent: ModelRef[]; favorite: ModelRef[]; variant: Record<string, string> },
  force: boolean,
  stats: { imported: number; skipped: number; conflicts: string[] },
) {
  const existingRecent = normalizeModelRefs(existing.recent)
  const existingFavorite = normalizeModelRefs(existing.favorite)
  const existingVariant = normalizeVariants(existing.variant)
  const mergeRefs = (base: ModelRef[], extra: ModelRef[]) => {
    if (force) {
      const merged = normalizeModelRefs([...extra, ...base])
      stats.imported += Math.max(0, merged.length - base.length)
      if (isDeepStrictEqual(base, merged)) stats.skipped++
      return merged
    }
    const seen = new Set(base.map((ref) => `${ref.providerID}/${ref.modelID}`))
    const merged = [...base]
    for (const ref of extra) {
      const key = `${ref.providerID}/${ref.modelID}`
      if (seen.has(key)) {
        stats.skipped++
        continue
      }
      seen.add(key)
      merged.push(ref)
      stats.imported++
    }
    return merged.slice(0, MAX_MODEL_ENTRIES)
  }
  const recent = mergeRefs(existingRecent, incoming.recent)
  const favorite = mergeRefs(existingFavorite, incoming.favorite)
  const variant: Record<string, string> = { ...existingVariant }
  for (const [key, value] of Object.entries(incoming.variant)) {
    if (!(key in variant)) {
      variant[key] = value
      stats.imported++
      continue
    }
    if (variant[key] === value) {
      stats.skipped++
      continue
    }
    if (force) {
      variant[key] = value
      stats.imported++
      continue
    }
    stats.skipped++
    stats.conflicts.push(`variant.${key}`)
  }
  return { ...existing, recent, favorite, variant }
}

export type PreferencesMigrationInput = {
  stateDirs: string[]
  targetStateDir: string
  dryRun: boolean
  force: boolean
}

/** Migrates OpenCode's TUI kv.json, model.json and prompt-history.jsonl. */
export async function migratePreferences(input: PreferencesMigrationInput): Promise<SectionReport> {
  const report = emptySection("preferences", "skipped")
  const notes = report.notes
  const stats = { imported: 0, skipped: 0, conflicts: [] as string[] }
  const targetKv = path.join(input.targetStateDir, "kv.json")
  const targetModel = path.join(input.targetStateDir, "model.json")
  const targetHistory = path.join(input.targetStateDir, "prompt-history.jsonl")

  // kv.json
  const kvFile = await firstExisting(input.stateDirs, "kv.json")
  if (kvFile) {
    try {
      const raw = await readJsoncFile(kvFile)
      if (isRecord(raw)) {
        const known: Record<string, unknown> = {}
        const unknown: string[] = []
        for (const [key, value] of Object.entries(raw)) {
          if (KNOWN_KV_KEYS.has(key)) known[key] = value
          else unknown.push(key)
        }
        const existingText = await readIfExists(targetKv)
        let existing: Record<string, unknown> = {}
        if (existingText) {
          try {
            const parsed = JSON.parse(existingText) as unknown
            if (isRecord(parsed)) existing = parsed
          } catch {
            existing = {}
          }
        }
        const merged = mergeKv(existing, known, input.force, stats)
        if (Object.keys(known).length > 0) {
          if (isDeepStrictEqual(existing, merged)) {
            report.items.push({ name: "kv.json", status: "skipped", detail: "already up to date" })
          } else if (input.dryRun) {
            report.items.push({ name: "kv.json", status: "dry-run", count: Object.keys(known).length })
          } else {
            const backup = await backupFile(targetKv)
            await writeJsonAtomic(targetKv, merged)
            report.items.push({
              name: "kv.json",
              status: "imported",
              count: Object.keys(known).length,
              detail: backup ? `backup: ${path.basename(backup)}` : undefined,
            })
          }
        } else {
          report.items.push({ name: "kv.json", status: "skipped", detail: "no known keys" })
        }
        if (unknown.length > 0) notes.push(`skipped unknown kv.json keys: ${unknown.join(", ")}`)
      }
    } catch (error) {
      report.failed++
      report.items.push({
        name: "kv.json",
        status: "failed",
        detail: error instanceof Error ? error.message : String(error),
      })
    }
  }

  // model.json
  const modelFile = await firstExisting(input.stateDirs, "model.json")
  if (modelFile) {
    try {
      const raw = await readJsoncFile(modelFile)
      if (isRecord(raw)) {
        const incoming = {
          recent: normalizeModelRefs(raw.recent),
          favorite: normalizeModelRefs(raw.favorite ?? raw.favorites),
          variant: normalizeVariants(raw.variant ?? raw.variants),
        }
        const existingText = await readIfExists(targetModel)
        let existing: Record<string, unknown> = {}
        if (existingText) {
          try {
            const parsed = JSON.parse(existingText) as unknown
            if (isRecord(parsed)) existing = parsed
          } catch {
            existing = {}
          }
        }
        const merged = mergeModelState(existing, incoming, input.force, stats)
        const incomingCount = incoming.recent.length + incoming.favorite.length + Object.keys(incoming.variant).length
        if (incomingCount === 0) {
          report.items.push({ name: "model.json", status: "skipped", detail: "no model entries" })
        } else if (isDeepStrictEqual(existing, merged)) {
          report.items.push({ name: "model.json", status: "skipped", detail: "already up to date" })
        } else if (input.dryRun) {
          report.items.push({ name: "model.json", status: "dry-run", count: incomingCount })
        } else {
          const backup = await backupFile(targetModel)
          await writeJsonAtomic(targetModel, merged)
          report.items.push({
            name: "model.json",
            status: "imported",
            count: incomingCount,
            detail: backup ? `backup: ${path.basename(backup)}` : undefined,
          })
        }
      }
    } catch (error) {
      report.failed++
      report.items.push({
        name: "model.json",
        status: "failed",
        detail: error instanceof Error ? error.message : String(error),
      })
    }
  }

  // prompt-history.jsonl
  const historyFile = await firstExisting(input.stateDirs, "prompt-history.jsonl")
  if (historyFile) {
    try {
      const incoming = parsePromptHistory(await fs.readFile(historyFile, "utf8"))
      const existingText = await readIfExists(targetHistory)
      const existing = existingText ? parsePromptHistory(existingText) : []
      const seen = new Set(existing.map((entry) => JSON.stringify(entry)))
      const merged = [...existing]
      let added = 0
      for (const entry of incoming) {
        const key = JSON.stringify(entry)
        if (seen.has(key)) continue
        seen.add(key)
        merged.push(entry)
        added++
      }
      const trimmed = merged.slice(-MAX_PROMPT_HISTORY)
      const output = trimmed.map((entry) => JSON.stringify(entry)).join("\n") + (trimmed.length ? "\n" : "")
      if (incoming.length === 0) {
        report.items.push({ name: "prompt-history.jsonl", status: "skipped", detail: "no valid entries" })
      } else if (existingText !== undefined && added === 0 && existingText === output) {
        report.items.push({ name: "prompt-history.jsonl", status: "skipped", detail: "already up to date" })
      } else if (input.dryRun) {
        report.items.push({ name: "prompt-history.jsonl", status: "dry-run", count: added })
      } else {
        const backup = await backupFile(targetHistory)
        await writeFileAtomic(targetHistory, output)
        report.items.push({
          name: "prompt-history.jsonl",
          status: "imported",
          count: added,
          detail: backup ? `backup: ${path.basename(backup)}` : undefined,
        })
      }
    } catch (error) {
      report.failed++
      report.items.push({
        name: "prompt-history.jsonl",
        status: "failed",
        detail: error instanceof Error ? error.message : String(error),
      })
    }
  }

  if (!kvFile && !modelFile && !historyFile) notes.push("no OpenCode preference files found")
  report.imported = stats.imported
  report.skipped += stats.skipped
  if (stats.conflicts.length > 0) notes.push(`kept existing CoderRupee values for: ${stats.conflicts.join(", ")}`)
  report.status = report.failed > 0 ? "failed" : report.imported > 0 ? "imported" : "skipped"
  return finalizeSection(report, input.dryRun)
}
