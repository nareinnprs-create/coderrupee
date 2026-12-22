import { Schema } from "effect"
import { Persistence } from "@/runtime/persistence/schema"
import { Persist, persisted } from "@/runtime/persistence/storage"

/** A local, privacy-safe diagnostic capture: recent UI events, state snapshots and playback markers. */
export type RewindEntry = {
  id: string
  time: number
  kind: "event" | "snapshot" | "action" | "recording"
  name: string
  detail?: string
  data?: Record<string, string | number | boolean>
}

export type RewindScalar = string | number | boolean
export type RewindValue = RewindScalar | null | RewindValue[] | { [key: string]: RewindValue }

/** Newest entries kept: bounded by count and approximate serialized size so local storage never grows unbounded. */
export const REWIND_LIMIT = 200
export const REWIND_MAX_BYTES = 64 * 1024
const STRING_LIMIT = 300
const KEYS_LIMIT = 30
const LIST_LIMIT = 20

const SECRET_KEY =
  /pass(word|phrase)?|secret|token|api[-_]?key|authorization|cookie|credential|private[-_]?key|session[-_]?id|bearer/i

const PATTERNS: readonly [RegExp, string][] = [
  [/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]"],
  [/\b(sk|rk|pk)-[A-Za-z0-9_-]{8,}/g, "[redacted]"],
  [/\b(gh[pousr]_|github_pat_)[A-Za-z0-9_]{8,}/g, "[redacted]"],
  [/(https?:\/\/)[^/\s:@]+:[^/\s@]+@/gi, "$1[redacted]@"],
  [/([?&](?:token|key|secret|password|auth)=)[^&#\s]+/gi, "$1[redacted]"],
]

const entrySchema = Persistence.struct({
  id: Schema.String,
  time: Schema.Number,
  kind: Schema.Literals(["event", "snapshot", "action", "recording"]),
  name: Schema.String,
  detail: Persistence.optional(Schema.String),
  data: Persistence.optional(
    Persistence.record(Schema.Union([Schema.String, Schema.Number, Schema.Boolean])),
  ),
})

export const rewindSchema = Persistence.struct({
  entries: Persistence.array(entrySchema),
})

const encoder = new TextEncoder()

function byteLength(value: string) {
  return encoder.encode(value).length
}

/** Removes common secret shapes and caps the length of any captured text. */
export function redactRewindString(value: string, limit = STRING_LIMIT) {
  let text = value
  for (const [pattern, replacement] of PATTERNS) text = text.replace(pattern, replacement)
  text = text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim()
  return text.length > limit ? `${text.slice(0, limit)}…` : text
}

/** Deep-sanitizes a JSON-like value for export: secret-looking keys and strings are redacted and depth/size bounded. */
export function sanitizeRewindValue(value: unknown, depth = 0): RewindValue | undefined {
  if (value === null) return null
  if (typeof value === "boolean") return value
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined
  if (typeof value === "string") return redactRewindString(value)
  if (depth >= 4) return "[truncated]"
  if (Array.isArray(value)) {
    return value.slice(0, LIST_LIMIT).flatMap((item) => {
      const next = sanitizeRewindValue(item, depth + 1)
      return next === undefined ? [] : [next]
    })
  }
  if (typeof value !== "object") return undefined
  const out: { [key: string]: RewindValue } = {}
  for (const [key, item] of Object.entries(value).slice(0, KEYS_LIMIT)) {
    if (SECRET_KEY.test(key)) {
      out[key] = "[redacted]"
      continue
    }
    const next = sanitizeRewindValue(item, depth + 1)
    if (next !== undefined) out[key] = next
  }
  return out
}

/** Sanitizes a flat data bag into scalars the persisted entry schema accepts. */
export function sanitizeRewindData(value: Record<string, unknown> | undefined): Record<string, RewindScalar> | undefined {
  if (!value) return undefined
  const out: Record<string, RewindScalar> = {}
  for (const [key, item] of Object.entries(value).slice(0, KEYS_LIMIT)) {
    if (SECRET_KEY.test(key)) {
      out[key] = "[redacted]"
      continue
    }
    if (typeof item === "string") out[key] = redactRewindString(item)
    else if (typeof item === "boolean") out[key] = item
    else if (typeof item === "number" && Number.isFinite(item)) out[key] = item
    else if (item !== undefined) {
      const sanitized = sanitizeRewindValue(item, 1)
      if (sanitized !== undefined) out[key] = redactRewindString(JSON.stringify(sanitized))
    }
  }
  return Object.keys(out).length > 0 ? out : undefined
}

export function sanitizeRewindEntry(entry: RewindEntry): RewindEntry {
  const data = sanitizeRewindData(entry.data)
  return {
    id: redactRewindString(entry.id, 80),
    time: entry.time,
    kind: entry.kind,
    name: redactRewindString(entry.name, 80),
    ...(entry.detail ? { detail: redactRewindString(entry.detail) } : {}),
    ...(data ? { data } : {}),
  }
}

/** Appends an entry and drops the oldest until both the count and serialized-byte caps hold. */
export function appendRewind(entries: readonly RewindEntry[], entry: RewindEntry): RewindEntry[] {
  const next = [...entries, sanitizeRewindEntry(entry)]
  while (next.length > REWIND_LIMIT) next.shift()
  while (next.length > 1 && byteLength(JSON.stringify(next)) > REWIND_MAX_BYTES) next.shift()
  return next
}

/** A safe, short description of the clicked/changed element: stable data hooks first, never user text or input values. */
export function describeTarget(target: {
  tagName?: string
  id?: string
  getAttribute?: (name: string) => string | null
} | null): string | undefined {
  if (!target) return undefined
  for (const attribute of ["data-action", "data-component", "data-slot", "data-testid"]) {
    const value = target.getAttribute?.(attribute)
    if (value && /^[A-Za-z0-9_.:-]{1,80}$/.test(value)) return `${attribute}=${value}`
  }
  if (target.id && /^[A-Za-z0-9_.:-]{1,80}$/.test(target.id)) return `#${target.id}`
  return target.tagName ? target.tagName.toLowerCase() : undefined
}

/** Builds a sanitized event entry from a DOM-like event; only safe hooks and checkbox state are kept. */
export function rewindEventEntry(input: {
  type: string
  target: { tagName?: string; id?: string; getAttribute?: (name: string) => string | null } | null
  checked?: boolean
}): Omit<RewindEntry, "id" | "time"> {
  const detail = describeTarget(input.target)
  return {
    kind: "event",
    name: redactRewindString(input.type, 40),
    ...(detail ? { detail } : {}),
    ...(typeof input.checked === "boolean" ? { data: { checked: input.checked } } : {}),
  }
}

/** Entries up to and including `index`, for scrubbing the recorded timeline. */
export function rewindAt(entries: readonly RewindEntry[], index: number) {
  if (entries.length === 0) return []
  const clamped = Math.max(0, Math.min(entries.length - 1, Math.trunc(index)))
  return entries.slice(0, clamped + 1)
}

/** The most recent state snapshot at or before `index`, which the viewer shows beside the timeline. */
export function snapshotAt(entries: readonly RewindEntry[], index: number): RewindEntry | undefined {
  for (let position = Math.min(index, entries.length - 1); position >= 0; position--) {
    const entry = entries[position]
    if (entry?.kind === "snapshot") return entry
  }
  return undefined
}

export function stepRewind(index: number, total: number, direction: 1 | -1) {
  if (total <= 0) return 0
  return Math.max(0, Math.min(total - 1, index + direction))
}

/** Serialized export: versioned, timestamped and re-sanitized even if older stored entries predate redaction. */
export function exportRewind(entries: readonly RewindEntry[], now: number) {
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date(now).toISOString(),
      entries: entries.map(sanitizeRewindEntry),
    },
    null,
    2,
  )
}

let sequence = 0

/** Local rewind capture store: persisted with a bounded ring buffer, with a manual snapshot and export. */
export function createRewindLog() {
  const [store, setStore] = persisted(Persist.global("developer.rewind"), rewindSchema, { entries: [] })

  const record = (entry: Omit<RewindEntry, "id" | "time">) => {
    const time = Date.now()
    sequence += 1
    const next = appendRewind(store.entries, { ...entry, id: `${time}-${sequence}`, time })
    setStore("entries", next)
  }

  return {
    entries: () => store.entries,
    record,
    snapshot(state: Record<string, unknown>) {
      record({ kind: "snapshot", name: "state", data: sanitizeRewindData(state) })
    },
    clear() {
      setStore("entries", [])
    },
    exportJson() {
      return exportRewind(store.entries, Date.now())
    },
  }
}
