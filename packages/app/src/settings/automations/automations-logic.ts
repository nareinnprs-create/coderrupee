import type { AutomationAction, AutomationInfo, AutomationInput, AutomationTrigger } from "../experimental-api"

export const automationTriggerPresets = [
  "once",
  "daily",
  "weekdays",
  "weekends",
  "interval",
  "hourly",
  "minutes",
  "monthly",
  "event",
  "custom",
] as const

export type AutomationTriggerPreset = (typeof automationTriggerPresets)[number]

export type AutomationForm = {
  name: string
  enabled: boolean
  triggerPreset: AutomationTriggerPreset
  at: string
  time: string
  dayOfMonth: string
  minutes: string
  every: string
  tz: string
  event: string
  eventArgs: string
  cron: string
  actionType: AutomationAction["type"]
  prompt: string
  promptTarget: "session" | "subagent"
  session: string
  agent: string
  command: string
  code: string
  acknowledgeExec: boolean
}

export type AutomationFormError =
  | "settings.automations.error.name"
  | "settings.automations.error.at"
  | "settings.automations.error.time"
  | "settings.automations.error.day"
  | "settings.automations.error.minutes"
  | "settings.automations.error.interval"
  | "settings.automations.error.event"
  | "settings.automations.error.args"
  | "settings.automations.error.cron"
  | "settings.automations.error.prompt"
  | "settings.automations.error.session"
  | "settings.automations.error.command"
  | "settings.automations.error.code"
  | "settings.automations.error.acknowledge"

export type AutomationBuildResult =
  | { input: AutomationInput; error?: undefined }
  | { input?: undefined; error: AutomationFormError }

export const defaultAutomationForm: AutomationForm = {
  name: "",
  enabled: true,
  triggerPreset: "daily",
  at: "",
  time: "09:00",
  dayOfMonth: "1",
  minutes: "15",
  every: "1 hour",
  tz: "",
  event: "",
  eventArgs: "",
  cron: "",
  actionType: "prompt",
  prompt: "",
  promptTarget: "subagent",
  session: "",
  agent: "",
  command: "",
  code: "",
  acknowledgeExec: false,
}

const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/

function parseTime(value: string) {
  const match = TIME.exec(value.trim())

  if (!match) return undefined

  return { hour: Number(match[1]), minute: Number(match[2]) }
}

function cronForTime(time: string, days: string, dayOfMonth?: string) {
  const parsed = parseTime(time)

  if (!parsed) return undefined

  return `${parsed.minute} ${parsed.hour} ${dayOfMonth ?? "*"} * ${days}`
}

function buildTrigger(form: AutomationForm): { trigger: AutomationTrigger; error?: undefined } | { trigger?: undefined; error: AutomationFormError } {
  const tz = form.tz.trim() || undefined

  switch (form.triggerPreset) {
    case "once": {
      if (!form.at.trim()) return { error: "settings.automations.error.at" }
      return { trigger: { type: "at", at: form.at.trim(), tz } }
    }
    case "daily": {
      const cron = cronForTime(form.time, "*")

      return cron ? { trigger: { type: "cron", cron, tz } } : { error: "settings.automations.error.time" }
    }
    case "weekdays": {
      const cron = cronForTime(form.time, "1-5")

      return cron ? { trigger: { type: "cron", cron, tz } } : { error: "settings.automations.error.time" }
    }
    case "weekends": {
      const cron = cronForTime(form.time, "0,6")

      return cron ? { trigger: { type: "cron", cron, tz } } : { error: "settings.automations.error.time" }
    }
    case "monthly": {
      const day = Number(form.dayOfMonth.trim())

      if (!Number.isInteger(day) || day < 1 || day > 31) return { error: "settings.automations.error.day" }
      const cron = cronForTime(form.time, "*", String(day))

      return cron ? { trigger: { type: "cron", cron, tz } } : { error: "settings.automations.error.time" }
    }
    case "hourly": {
      const cron = cronForTime(form.time, "*")
      const parsed = parseTime(form.time)

      if (!cron || !parsed) return { error: "settings.automations.error.time" }
      return { trigger: { type: "cron", cron: `${parsed.minute} * * * *`, tz } }
    }
    case "minutes": {
      const minutes = Number(form.minutes.trim())

      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 59) return { error: "settings.automations.error.minutes" }
      return { trigger: { type: "cron", cron: `*/${minutes} * * * *`, tz } }
    }
    case "interval": {
      if (!form.every.trim()) return { error: "settings.automations.error.interval" }
      return { trigger: { type: "every", every: form.every.trim(), tz } }
    }
    case "event": {
      if (!form.event.trim()) return { error: "settings.automations.error.event" }
      const raw = form.eventArgs.trim()
      let args: unknown

      if (raw) {
        try {
          args = JSON.parse(raw)
        } catch {
          return { error: "settings.automations.error.args" }
        }
      }
      return { trigger: { type: "event", event: form.event.trim(), args } }
    }
    case "custom": {
      if (!form.cron.trim()) return { error: "settings.automations.error.cron" }
      return { trigger: { type: "cron", cron: form.cron.trim(), tz } }
    }
  }
}

function buildAction(form: AutomationForm): { action: AutomationAction; error?: undefined } | { action?: undefined; error: AutomationFormError } {
  if (form.actionType === "prompt") {
    if (!form.prompt.trim()) return { error: "settings.automations.error.prompt" }

    if (form.promptTarget === "session") {
      if (!form.session.trim()) return { error: "settings.automations.error.session" }
      return {
        action: {
          type: "prompt",
          prompt: form.prompt.trim(),
          session: form.session.trim(),
        },
      }
    }

    return {
      action: {
        type: "prompt",
        prompt: form.prompt.trim(),
        agent: form.agent.trim() || undefined,
      },
    }
  }

  if (!form.acknowledgeExec) return { error: "settings.automations.error.acknowledge" }

  if (form.actionType === "shell") {
    if (!form.command.trim()) return { error: "settings.automations.error.command" }
    return { action: { type: "shell", command: form.command.trim() } }
  }

  if (!form.code.trim()) return { error: "settings.automations.error.code" }
  return { action: { type: "code", code: form.code.trim() } }
}

/** Validates and converts the editor form into the automation create/update payload. */
export function buildAutomationInput(form: AutomationForm): AutomationBuildResult {
  if (!form.name.trim()) return { error: "settings.automations.error.name" }
  const trigger = buildTrigger(form)

  if (trigger.error) return { error: trigger.error }
  const action = buildAction(form)

  if (action.error) return { error: action.error }

  return {
    input: {
      name: form.name.trim(),
      enabled: form.enabled,
      trigger: trigger.trigger,
      action: action.action,
    },
  }
}

export function automationFormFromInfo(info: AutomationInfo): AutomationForm {
  const form: AutomationForm = {
    ...defaultAutomationForm,
    name: info.name ?? "",
    enabled: info.enabled ?? info.status !== "paused",
  }
  const trigger = info.trigger

  if (trigger?.type === "at") {
    form.triggerPreset = "once"
    form.at = trigger.at ?? ""
    form.tz = trigger.tz ?? ""
  } else if (trigger?.type === "every") {
    form.triggerPreset = "interval"
    form.every = trigger.every ?? ""
    form.tz = trigger.tz ?? ""
  } else if (trigger?.type === "event") {
    form.triggerPreset = "event"
    form.event = trigger.event ?? ""
    form.eventArgs = trigger.args === undefined ? "" : JSON.stringify(trigger.args)
  } else if (trigger?.type === "cron") {
    form.tz = trigger.tz ?? ""
    const cron = trigger.cron ?? ""
    form.cron = cron
    const minuteStep = /^\*\/(\d+) \* \* \* \*$/.exec(cron)

    if (minuteStep) {
      form.triggerPreset = "minutes"
      form.minutes = minuteStep[1] ?? "15"
    } else if (/^\d+ \* \* \* \*$/.test(cron)) {
      form.triggerPreset = "hourly"
      form.time = `00:${cron.split(" ")[0]!.padStart(2, "0")}`
    } else {
      const parts = cron.split(/\s+/)

      if (parts.length === 5) {
        const time = `${parts[1]!.padStart(2, "0")}:${parts[0]!.padStart(2, "0")}`

        if (parts[2] === "*" && parts[3] === "*" && parts[4] === "*") {
          form.triggerPreset = "daily"
          form.time = time
        } else if (parts[2] === "*" && parts[3] === "*" && parts[4] === "1-5") {
          form.triggerPreset = "weekdays"
          form.time = time
        } else if (parts[2] === "*" && parts[3] === "*" && (parts[4] === "0,6" || parts[4] === "6,0")) {
          form.triggerPreset = "weekends"
          form.time = time
        } else if (parts[2] !== "*" && parts[3] === "*" && parts[4] === "*") {
          form.triggerPreset = "monthly"
          form.dayOfMonth = parts[2]!
          form.time = time
        } else {
          form.triggerPreset = "custom"
        }
      } else {
        form.triggerPreset = "custom"
      }
    }
  }

  const action = info.action

  if (action) {
    form.actionType = action.type

    if (action.type === "prompt") {
      const session = action.session ?? info.sessionID ?? ""
      form.prompt = action.prompt ?? ""
      form.promptTarget = session ? "session" : "subagent"
      form.session = session
      form.agent = action.agent ?? ""
    } else if (action.type === "shell") {
      form.command = action.command ?? ""
      form.acknowledgeExec = true
    } else {
      form.code = action.code ?? ""
      form.acknowledgeExec = true
    }
  }

  return form
}

export function describeTrigger(trigger: AutomationTrigger | undefined) {
  if (!trigger) return { kind: "unknown" as const, detail: "" }
  const detail =
    trigger.type === "cron"
      ? [trigger.cron, trigger.tz].filter(Boolean).join(" · ")
      : trigger.type === "every"
        ? [trigger.every, trigger.tz].filter(Boolean).join(" · ")
        : trigger.type === "at"
          ? [trigger.at, trigger.tz].filter(Boolean).join(" · ")
          : trigger.event ?? ""

  return { kind: trigger.type, detail }
}

export type NextRunDescriptor =
  | { state: "paused" }
  | { state: "running" }
  | { state: "none" }
  | { state: "due" }
  | { state: "future"; ms: number }

export function nextRunDescriptor(info: AutomationInfo, now: number): NextRunDescriptor {
  if (info.running) return { state: "running" }

  if (info.status === "paused" || info.enabled === false) return { state: "paused" }

  if (info.nextDueAt === undefined) return { state: "none" }
  const delta = info.nextDueAt - now

  if (delta <= 0) return { state: "due" }
  return { state: "future", ms: delta }
}

export function sortAutomations(list: readonly AutomationInfo[]) {
  const rank = (item: AutomationInfo) =>
    item.running ? 0 : item.status === "paused" || item.enabled === false ? 2 : 1

  return [...list].sort((a, b) => rank(a) - rank(b) || (a.nextDueAt ?? Infinity) - (b.nextDueAt ?? Infinity))
}

export function automationTitle(info: AutomationInfo) {
  return info.name || info.action?.prompt?.slice(0, 60) || info.id
}
