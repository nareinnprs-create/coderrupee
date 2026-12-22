import { describe, expect, test } from "bun:test"
import {
  appendRewind,
  describeTarget,
  exportRewind,
  redactRewindString,
  REWIND_LIMIT,
  REWIND_MAX_BYTES,
  rewindAt,
  rewindEventEntry,
  sanitizeRewindData,
  sanitizeRewindValue,
  snapshotAt,
  stepRewind,
  type RewindEntry,
} from "./rewind"

const entry = (index: number, overrides: Partial<RewindEntry> = {}): RewindEntry => ({
  id: String(index),
  time: index,
  kind: "event",
  name: "click",
  detail: `data-action=row-${index}`,
  ...overrides,
})

describe("rewind local capture", () => {
  test("keeps the newest entries within both the count and byte caps", () => {
    let entries: RewindEntry[] = []
    for (let index = 0; index < REWIND_LIMIT + 25; index++) entries = appendRewind(entries, entry(index))

    expect(entries).toHaveLength(REWIND_LIMIT)
    expect(entries[0]?.id).toBe("25")
    expect(entries.at(-1)?.id).toBe(String(REWIND_LIMIT + 24))

    let large: RewindEntry[] = []
    for (let index = 0; index < 300; index++) {
      large = appendRewind(large, entry(index, { detail: "x".repeat(280) }))
    }
    expect(large.length).toBeLessThan(300)
    expect(large.length).toBeLessThanOrEqual(REWIND_LIMIT)
    expect(JSON.stringify(large).length).toBeLessThanOrEqual(REWIND_MAX_BYTES + 600)
    expect(large.at(-1)?.id).toBe("299")
  })

  test("redacts secrets in strings, keys, nested data and exports", () => {
    expect(redactRewindString("Authorization: Bearer abc.def.ghi")).toBe("Authorization: Bearer [redacted]")
    expect(redactRewindString("key sk-1234567890abcdef")).toBe("key [redacted]")
    expect(redactRewindString("https://user:pass@example.com/path?token=secret&a=1")).toBe(
      "https://[redacted]@example.com/path?token=[redacted]&a=1",
    )
    expect(redactRewindString("a".repeat(400)).length).toBe(301)
    expect(redactRewindString("hello\u0000\u0007 world")).toBe("hello world")

    expect(
      sanitizeRewindData({
        action: "click",
        password: "hunter2",
        nested: { apiKey: "sk-1234567890abcdef", ok: true },
        list: ["Bearer xyz", 2, null],
        checked: false,
      }),
    ).toEqual({
      action: "click",
      password: "[redacted]",
      nested: '{"apiKey":"[redacted]","ok":true}',
      list: '["Bearer [redacted]",2,null]',
      checked: false,
    })
    expect(sanitizeRewindValue({ token: "abc", safe: { count: 1 } })).toEqual({
      token: "[redacted]",
      safe: { count: 1 },
    })
    expect(sanitizeRewindValue(Number.NaN)).toBeUndefined()
  })

  test("describes only safe element hooks, never user text or unsafe ids", () => {
    const target = (attributes: Record<string, string>, tagName = "BUTTON", id = "") => ({
      tagName,
      id,
      getAttribute: (name: string) => attributes[name] ?? null,
    })

    expect(describeTarget(target({ "data-action": "settings-developer-rewind", "data-component": "x" }))).toBe(
      "data-action=settings-developer-rewind",
    )
    expect(describeTarget(target({ "data-component": "button", "data-slot": "row" }))).toBe("data-component=button")
    expect(describeTarget(target({ "data-action": "bad value with spaces" }, "button", "safe-id"))).toBe("#safe-id")
    expect(describeTarget(target({ "data-action": "bad value" }, "button", "bad id"))).toBe("button")
    expect(describeTarget(target({ "data-action": "<script>" }, "div"))).toBe("div")
    expect(describeTarget(null)).toBeUndefined()
  })

  test("records event metadata without input values", () => {
    const event = rewindEventEntry({
      type: "change",
      target: { tagName: "input", getAttribute: (name) => (name === "data-action" ? "setting-toggle" : null) },
      checked: true,
    })
    expect(event).toEqual({
      kind: "event",
      name: "change",
      detail: "data-action=setting-toggle",
      data: { checked: true },
    })
    expect(JSON.stringify(event)).not.toContain("hunter2")
  })

  test("scrubs, steps and finds the nearest state snapshot", () => {
    const entries = [
      entry(0),
      entry(1, { kind: "snapshot", name: "state", data: { rewind: true } }),
      entry(2),
      entry(3, { kind: "snapshot", name: "state", data: { rewind: false } }),
      entry(4),
    ]

    expect(rewindAt(entries, 2).map((item) => item.id)).toEqual(["0", "1", "2"])
    expect(rewindAt(entries, 99).map((item) => item.id)).toEqual(["0", "1", "2", "3", "4"])
    expect(rewindAt(entries, -5).map((item) => item.id)).toEqual(["0"])
    expect(rewindAt([], 3)).toEqual([])
    expect(snapshotAt(entries, 2)?.id).toBe("1")
    expect(snapshotAt(entries, 4)?.id).toBe("3")
    expect(snapshotAt(entries, 0)).toBeUndefined()
    expect(stepRewind(0, 5, -1)).toBe(0)
    expect(stepRewind(0, 5, 1)).toBe(1)
    expect(stepRewind(4, 5, 1)).toBe(4)
    expect(stepRewind(0, 0, 1)).toBe(0)
  })

  test("exports a versioned, sanitized capture", () => {
    const parsed = JSON.parse(
      exportRewind([entry(1, { data: { password: "secret", checked: true }, detail: "Bearer abc" })], 1_700_000_000_000),
    )
    expect(parsed.version).toBe(1)
    expect(parsed.exportedAt).toBe(new Date(1_700_000_000_000).toISOString())
    expect(parsed.entries[0].data).toEqual({ password: "[redacted]", checked: true })
    expect(parsed.entries[0].detail).toBe("Bearer [redacted]")
    expect(JSON.stringify(parsed)).not.toContain("secret")
  })
})
