import { describe, expect, test } from "bun:test"
import {
  automationFormFromInfo,
  buildAutomationInput,
  defaultAutomationForm,
  describeTrigger,
  nextRunDescriptor,
  sortAutomations,
} from "./automations-logic"

const base = { ...defaultAutomationForm, name: "Morning" }

describe("automation form", () => {
  test.each([
    ["daily", { triggerPreset: "daily", time: "09:30" }, "30 9 * * *"],
    ["weekdays", { triggerPreset: "weekdays", time: "08:05" }, "5 8 * * 1-5"],
    ["weekends", { triggerPreset: "weekends", time: "10:00" }, "0 10 * * 0,6"],
    ["hourly", { triggerPreset: "hourly", time: "00:15" }, "15 * * * *"],
    ["monthly", { triggerPreset: "monthly", time: "07:00", dayOfMonth: "15" }, "0 7 15 * *"],
    ["minutes", { triggerPreset: "minutes", minutes: "20" }, "*/20 * * * *"],
  ] as const)("builds the %s cron trigger", (_, overrides, cron) => {
    const result = buildAutomationInput({ ...base, ...overrides, prompt: "Go", actionType: "prompt" })

    expect(result.error).toBeUndefined()
    expect(result.input?.trigger).toEqual({ type: "cron", cron, tz: undefined })
  })

  test("builds once, interval, event and custom cron triggers", () => {
    expect(
      buildAutomationInput({ ...base, triggerPreset: "once", at: "2026-10-27T09:00", prompt: "p" }).input?.trigger,
    ).toEqual({ type: "at", at: "2026-10-27T09:00", tz: undefined })
    expect(
      buildAutomationInput({ ...base, triggerPreset: "interval", every: "2 hours", tz: "UTC", prompt: "p" }).input
        ?.trigger,
    ).toEqual({ type: "every", every: "2 hours", tz: "UTC" })
    expect(
      buildAutomationInput({
        ...base,
        triggerPreset: "event",
        event: "session.idle",
        eventArgs: '{"root":true}',
        prompt: "p",
      }).input?.trigger,
    ).toEqual({ type: "event", event: "session.idle", args: { root: true } })
    expect(buildAutomationInput({ ...base, triggerPreset: "custom", cron: "*/5 * * * *", prompt: "p" }).input?.trigger).toEqual({
      type: "cron",
      cron: "*/5 * * * *",
      tz: undefined,
    })
  })

  test("validates required fields and shell/code opt-in", () => {
    expect(buildAutomationInput({ ...base, name: " ", prompt: "p" }).error).toBe("settings.automations.error.name")
    expect(buildAutomationInput({ ...base, triggerPreset: "minutes", minutes: "0", prompt: "p" }).error).toBe(
      "settings.automations.error.minutes",
    )
    expect(buildAutomationInput({ ...base, triggerPreset: "event", event: "x", eventArgs: "{bad", prompt: "p" }).error).toBe(
      "settings.automations.error.args",
    )
    expect(buildAutomationInput({ ...base, actionType: "shell", command: "echo hi", acknowledgeExec: false }).error).toBe(
      "settings.automations.error.acknowledge",
    )
    expect(
      buildAutomationInput({ ...base, actionType: "shell", command: "echo hi", acknowledgeExec: true }).input?.action,
    ).toEqual({ type: "shell", command: "echo hi" })
    expect(
      buildAutomationInput({ ...base, actionType: "code", code: "console.log(1)", acknowledgeExec: true }).input?.action,
    ).toEqual({ type: "code", code: "console.log(1)" })
  })

  test("builds prompt actions for a new subagent or an existing session", () => {
    expect(
      buildAutomationInput({ ...base, prompt: "Summarize", promptTarget: "subagent", agent: "explore" }).input?.action,
    ).toEqual({ type: "prompt", prompt: "Summarize", agent: "explore" })
    expect(
      buildAutomationInput({ ...base, prompt: "Summarize", promptTarget: "session", session: "ses_1" }).input?.action,
    ).toEqual({ type: "prompt", prompt: "Summarize", session: "ses_1" })
    expect(
      buildAutomationInput({ ...base, prompt: "Summarize", promptTarget: "session", session: "" }).error,
    ).toBe("settings.automations.error.session")
  })

  test("round trips an automation into the edit form", () => {
    const form = automationFormFromInfo({
      id: "a1",
      name: "Weekday",
      enabled: true,
      trigger: { type: "cron", cron: "30 9 * * 1-5", tz: "UTC" },
      action: { type: "prompt", prompt: "Check", agent: "general" },
    })

    expect(form).toMatchObject({
      name: "Weekday",
      triggerPreset: "weekdays",
      time: "09:30",
      tz: "UTC",
      actionType: "prompt",
      prompt: "Check",
      promptTarget: "subagent",
      agent: "general",
    })

    const session = automationFormFromInfo({
      id: "a3",
      sessionID: "ses_1",
      trigger: { type: "cron", cron: "0 9 * * *" },
      action: { type: "prompt", prompt: "Continue" },
    })

    expect(session).toMatchObject({ promptTarget: "session", session: "ses_1" })

    const code = automationFormFromInfo({
      id: "a2",
      trigger: { type: "event", event: "session.idle", args: { root: true } },
      action: { type: "code", code: "return 1" },
    })

    expect(code).toMatchObject({
      triggerPreset: "event",
      event: "session.idle",
      eventArgs: '{"root":true}',
      actionType: "code",
      code: "return 1",
      acknowledgeExec: true,
    })
  })

  test("describes triggers, next run state, and ordering", () => {
    expect(describeTrigger({ type: "cron", cron: "0 9 * * *", tz: "UTC" })).toEqual({
      kind: "cron",
      detail: "0 9 * * * · UTC",
    })
    expect(describeTrigger(undefined)).toEqual({ kind: "unknown", detail: "" })

    const now = 1000
    expect(nextRunDescriptor({ id: "a", running: true, nextDueAt: 0 }, now)).toEqual({ state: "running" })
    expect(nextRunDescriptor({ id: "a", status: "paused", nextDueAt: 0 }, now)).toEqual({ state: "paused" })
    expect(nextRunDescriptor({ id: "a" }, now)).toEqual({ state: "none" })
    expect(nextRunDescriptor({ id: "a", nextDueAt: now }, now)).toEqual({ state: "due" })
    expect(nextRunDescriptor({ id: "a", nextDueAt: now + 5000 }, now)).toEqual({ state: "future", ms: 5000 })

    const sorted = sortAutomations([
      { id: "paused", status: "paused", nextDueAt: 1 },
      { id: "later", nextDueAt: 20 },
      { id: "running", running: true, nextDueAt: 30 },
      { id: "sooner", nextDueAt: 10 },
    ])

    expect(sorted.map((item) => item.id)).toEqual(["running", "sooner", "later", "paused"])
  })
})
