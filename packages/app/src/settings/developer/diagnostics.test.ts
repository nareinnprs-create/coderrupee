import { expect, test } from "bun:test"
import { appendDiagnostic, DIAGNOSTIC_LIMIT, type DiagnosticEntry } from "./diagnostics"

test("local diagnostics log keeps the newest bounded entries", () => {
  const entry = (index: number): DiagnosticEntry => ({
    id: String(index),
    time: index,
    kind: "snapshot",
    message: `entry ${index}`,
  })

  let entries: DiagnosticEntry[] = []

  for (let index = 0; index < DIAGNOSTIC_LIMIT + 5; index++) entries = appendDiagnostic(entries, entry(index))

  expect(entries).toHaveLength(DIAGNOSTIC_LIMIT)
  expect(entries[0]?.id).toBe("5")
  expect(entries.at(-1)?.id).toBe(String(DIAGNOSTIC_LIMIT + 4))
})
