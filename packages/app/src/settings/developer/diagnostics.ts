import { Schema } from "effect"
import { Persistence } from "@/runtime/persistence/schema"
import { Persist, persisted } from "@/runtime/persistence/storage"

export type DiagnosticEntry = {
  id: string
  time: number
  kind: string
  message: string
}

export const DIAGNOSTIC_LIMIT = 50

export const diagnosticsSchema = Persistence.struct({
  entries: Persistence.array(
    Persistence.struct({
      id: Schema.String,
      time: Schema.Number,
      kind: Schema.String,
      message: Schema.String,
    }),
  ),
})

/** Keeps the newest `DIAGNOSTIC_LIMIT` entries so the local capture store stays bounded. */
export function appendDiagnostic(entries: readonly DiagnosticEntry[], entry: DiagnosticEntry) {
  return [...entries, entry].slice(-DIAGNOSTIC_LIMIT)
}

/** Minimal local capture store for the diagnostic viewer when the server has no rewind/diagnostics endpoint. */
export function createDiagnosticsLog() {
  const [store, setStore] = persisted(Persist.global("developer.diagnostics"), diagnosticsSchema, { entries: [] })

  return {
    entries: () => store.entries,
    add(entry: DiagnosticEntry) {
      setStore("entries", (current) => appendDiagnostic(current, entry))
    },
    clear() {
      setStore("entries", [])
    },
  }
}
