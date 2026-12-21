import { describe, expect, test } from "bun:test"
import { expiredSnoozes, isSnoozed, nextSnoozeExpiry, pruneSnoozed, snoozeUntil } from "./snooze"

describe("tab snooze", () => {
  const now = new Date(2026, 11, 21, 15, 30, 0).getTime()

  test("presets add the expected durations", () => {
    expect(snoozeUntil("30m", now)).toBe(now + 30 * 60_000)
    expect(snoozeUntil("1h", now)).toBe(now + 60 * 60_000)
    expect(snoozeUntil("3h", now)).toBe(now + 3 * 60 * 60_000)
  })

  test("tomorrow lands at 09:00 local time the next day", () => {
    const until = snoozeUntil("tomorrow", now)
    const date = new Date(until)
    expect(date.getDate()).toBe(22)
    expect(date.getHours()).toBe(9)
    expect(date.getMinutes()).toBe(0)
  })

  test("tomorrow after midnight still moves to the following morning", () => {
    const late = new Date(2026, 11, 21, 0, 5, 0).getTime()
    const date = new Date(snoozeUntil("tomorrow", late))
    expect(date.getDate()).toBe(22)
    expect(date.getHours()).toBe(9)
  })

  test("reports active snoozes and prunes expired ones", () => {
    const entries = {
      a: { until: now + 1000 },
      b: { until: now - 1 },
      c: { until: now + 5000 },
    }
    expect(isSnoozed({ a: now + 1000, b: now }, "a", now)).toBe(true)
    expect(isSnoozed({ a: now + 1000, b: now }, "b", now)).toBe(false)
    expect(isSnoozed({ a: now + 1000 }, "missing", now)).toBe(false)
    expect(Object.keys(pruneSnoozed(entries, now))).toEqual(["a", "c"])
    expect(nextSnoozeExpiry(entries, now)).toBe(now + 1000)
    expect(expiredSnoozes(entries, now).map(([key]) => key)).toEqual(["b"])
  })
})
