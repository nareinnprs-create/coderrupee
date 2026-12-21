import { describe, expect, test } from "bun:test"
import { Cron, DateTime } from "effect"
import { durationMillis, eventArgsMatch, finished, following, nextCron } from "@/session/schedule"
import { Schedule as ScheduleSchema } from "@coderrupee/schema/schedule"
import { SessionID } from "@coderrupee/schema/session-id"

// Time-trigger slot math ported from upstream schedule.ts: "every" keeps its
// phase and skips missed slots in one jump, one-shots never re-fire, and cron
// expressions land strictly after now.

const MINUTE = 60_000

describe("durationMillis", () => {
  test("parses duration strings", () => {
    expect(durationMillis("90 seconds")).toBe(90_000)
    expect(durationMillis("5 minutes")).toBe(5 * MINUTE)
    expect(durationMillis("2 hours")).toBe(2 * 60 * MINUTE)
  })

  test("rejects non-durations", () => {
    expect(durationMillis("abc")).toBeUndefined()
    expect(durationMillis("5 lightyears")).toBeUndefined()
  })
})

describe("following", () => {
  test("one-shots never re-fire", () => {
    expect(following({ when: { type: "in", in: "5 minutes" }, tz: "UTC", next_due_at: 1_000 }, 2_000)).toBeUndefined()
    expect(following({ when: { type: "at", at: "2026-01-01T09:00" }, tz: "UTC", next_due_at: 1_000 }, 2_000)).toBeUndefined()
  })

  test("every keeps its phase and skips missed slots", () => {
    // Due at t0, now is 2.5 intervals later -> next slot is exactly 3 intervals after due.
    const t0 = 1_000_000
    const next = following({ when: { type: "every", every: "1 minute" }, tz: "UTC", next_due_at: t0 }, t0 + 150_000)
    expect(next).toBe(t0 + 3 * MINUTE)
  })

  test("every falls back to now + interval when never fired", () => {
    const now = 500_000
    const next = following({ when: { type: "every", every: "1 minute" }, tz: "UTC", next_due_at: null }, now)
    expect(next).toBe(now + MINUTE)
  })
})

describe("nextCron", () => {
  test("returns the next matching slot strictly after now", () => {
    const cron = Cron.parseUnsafe("0 9 * * *", "UTC")
    const now = DateTime.toEpochMillis(DateTime.makeUnsafe("2026-11-16T10:00:00Z"))
    const next = nextCron(cron, now)
    expect(next).toBe(DateTime.toEpochMillis(DateTime.makeUnsafe("2026-11-17T09:00:00Z")))
  })
})

describe("legacy schedule action conversion", () => {
  test("preserves prompt agent and session overrides", () => {
    const sessionID = SessionID.make("ses_legacy")
    const input = ScheduleSchema.toCreateInput(sessionID, {
      prompt: "triage",
      agent: "general",
      session: "ses_override",
    })
    expect(input.action).toEqual({
      type: "prompt",
      prompt: "triage",
      agent: "general",
      session: "ses_override",
    })
  })
})

describe("eventArgsMatch", () => {
  test("matches every expected arg and ignores extra delivered args", () => {
    expect(eventArgsMatch(undefined, undefined)).toBe(true)
    expect(eventArgsMatch({ channel: "ops" }, { channel: "ops", other: 1 })).toBe(true)
    expect(eventArgsMatch({ channel: "ops" }, { channel: "dev" })).toBe(false)
    expect(eventArgsMatch({ channel: "ops" }, undefined)).toBe(false)
  })
})

describe("finished", () => {
  test("one-shot without a next slot is finished", () => {
    expect(finished({ ends_at: null }, undefined, null)).toBe(true)
  })

  test("exhausted remaining runs finish the schedule", () => {
    expect(finished({ ends_at: null }, 5_000, 0)).toBe(true)
    expect(finished({ ends_at: null }, 5_000, 2)).toBe(false)
  })

  test("a next slot past ends_at finishes the schedule", () => {
    expect(finished({ ends_at: 4_000 }, 5_000, null)).toBe(true)
    expect(finished({ ends_at: 6_000 }, 5_000, null)).toBe(false)
  })
})
