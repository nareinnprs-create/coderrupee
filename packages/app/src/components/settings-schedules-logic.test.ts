import { describe, expect, test } from "bun:test"
import type { ScheduleInfo } from "@coderrupee/sdk/v2/client"
import { buildCreateRequest, describeNext, describeWhen, sortSchedules, type CreateForm } from "./settings-schedules-logic"

const form: CreateForm = {
  sessionID: "ses_1",
  name: "Morning triage",
  prompt: "Check CI and triage failures",
  kind: "every",
  value: "1 hour",
  times: "",
}

const info = (input: Partial<ScheduleInfo> & Pick<ScheduleInfo, "id" | "status">): ScheduleInfo => ({
  when: { type: "every", every: "1 hour" },
  tz: "UTC",
  action: { type: "prompt", prompt: "wake" },
  runCount: 0,
  time: { created: 0, updated: 0 },
  ...input,
})

describe("schedule create form", () => {
  test("builds a recurring request", () => {
    expect(buildCreateRequest(form)).toEqual({
      request: {
        sessionID: "ses_1",
        name: "Morning triage",
        when: { type: "every", every: "1 hour" },
        ends: undefined,
        prompt: "Check CI and triage failures",
      },
    })
  })

  test("adds a stop-after limit", () => {
    const result = buildCreateRequest({ ...form, times: "3" })
    expect(result.request?.ends).toEqual({ times: 3 })
  })

  test("rejects a missing session, prompt or when", () => {
    expect(buildCreateRequest({ ...form, sessionID: undefined }).error).toBe("Choose the session the schedule wakes.")
    expect(buildCreateRequest({ ...form, prompt: "  " }).error).toBe("Write the prompt the session receives.")
    expect(buildCreateRequest({ ...form, value: "" }).error).toBe("Set when it should run.")
  })

  test("rejects a non-integer stop-after value", () => {
    expect(buildCreateRequest({ ...form, times: "1.5" }).error).toBe("Stop after must be a whole number of runs.")
    expect(buildCreateRequest({ ...form, times: "0" }).error).toBe("Stop after must be a whole number of runs.")
  })
})

describe("schedule descriptions", () => {
  test("describes every when kind", () => {
    expect(describeWhen({ type: "in", in: "20 minutes" })).toBe("once in 20 minutes")
    expect(describeWhen({ type: "at", at: "2026-10-27T09:00" })).toBe("at 2026-10-27T09:00")
    expect(describeWhen({ type: "every", every: "1 hour" })).toBe("every 1 hour")
    expect(describeWhen({ type: "cron", cron: "0 9 * * 1-5" })).toBe("cron 0 9 * * 1-5")
  })

  test("describes the next run relative to now", () => {
    const now = 1_000_000
    expect(describeNext(info({ id: "a", status: "active", nextDueAt: now + 30_000 }), now)).toBe("in under a minute")
    expect(describeNext(info({ id: "a", status: "active", nextDueAt: now + 5 * 60_000 }), now)).toBe("in 5m")
    expect(describeNext(info({ id: "a", status: "active", nextDueAt: now + 3 * 3_600_000 }), now)).toBe("in 3h")
    expect(describeNext(info({ id: "a", status: "active", nextDueAt: now - 1 }), now)).toBe("due now")
    expect(describeNext(info({ id: "a", status: "paused", nextDueAt: now }), now)).toBe("paused")
    expect(describeNext(info({ id: "a", status: "done" }), now)).toBe("finished")
    expect(describeNext(info({ id: "a", status: "active" }), now)).toBe("no next run")
  })

  test("sorts active schedules first, soonest next", () => {
    const sorted = sortSchedules([
      info({ id: "done", status: "done" }),
      info({ id: "later", status: "active", nextDueAt: 900 }),
      info({ id: "paused", status: "paused", nextDueAt: 100 }),
      info({ id: "soon", status: "active", nextDueAt: 500 }),
    ])
    expect(sorted.map((item) => item.id)).toEqual(["soon", "later", "paused", "done"])
  })
})

