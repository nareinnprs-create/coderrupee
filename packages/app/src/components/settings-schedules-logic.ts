import type { ScheduleInfo, ScheduleWhen } from "@coderrupee/sdk/v2/client"

export type WhenKind = "in" | "every" | "at" | "cron"

export type CreateForm = {
  sessionID?: string
  name: string
  prompt: string
  kind: WhenKind
  value: string
  times: string
}

type CreateWhen = Extract<ScheduleWhen, { type: WhenKind }>

export type CreateRequest = {
  sessionID: string
  name?: string
  when: CreateWhen
  ends?: { times: number }
  prompt: string
}

export type CreateResult = { request: CreateRequest; error?: never } | { request?: never; error: string }

/** Validates the create form. Kept pure so the page only renders the result. */
export function buildCreateRequest(form: CreateForm): CreateResult {
  if (!form.sessionID) return { error: "Choose the session the schedule wakes." }
  if (!form.prompt.trim()) return { error: "Write the prompt the session receives." }
  if (!form.value.trim()) return { error: "Set when it should run." }

  const times = form.times.trim()
  if (times && (!Number.isInteger(Number(times)) || Number(times) < 1)) {
    return { error: "Stop after must be a whole number of runs." }
  }

  return {
    request: {
      sessionID: form.sessionID,
      name: form.name.trim() || undefined,
      when: when(form.kind, form.value.trim()),
      ends: times ? { times: Number(times) } : undefined,
      prompt: form.prompt.trim(),
    },
  }
}

function when(kind: WhenKind, value: string): CreateWhen {
  if (kind === "in") return { type: "in", in: value }
  if (kind === "at") return { type: "at", at: value }
  if (kind === "every") return { type: "every", every: value }
  return { type: "cron", cron: value }
}

export function describeWhen(value: ScheduleWhen): string {
  switch (value.type) {
    case "in":
      return `once in ${value.in}`
    case "at":
      return `at ${value.at}`
    case "every":
      return `every ${value.every}`
    case "cron":
      return `cron ${value.cron}`
    case "event":
      return `on ${value.server}/${value.event}`
  }
}

export function describeNext(schedule: ScheduleInfo, now: number): string {
  if (schedule.status === "done") return "finished"
  if (schedule.status === "paused") return "paused"
  if (schedule.nextDueAt === undefined) return "no next run"
  const delta = schedule.nextDueAt - now
  if (delta <= 0) return "due now"
  const minutes = Math.floor(delta / 60_000)
  if (minutes < 1) return "in under a minute"
  if (minutes < 60) return `in ${minutes}m`
  const hours = Math.round(minutes / 60)
  if (hours < 48) return `in ${hours}h`
  return `in ${Math.round(hours / 24)}d`
}

export function sortSchedules(list: ScheduleInfo[]): ScheduleInfo[] {
  const rank = { active: 0, paused: 1, done: 2 } as const
  return [...list].sort(
    (a, b) => rank[a.status] - rank[b.status] || (a.nextDueAt ?? Infinity) - (b.nextDueAt ?? Infinity),
  )
}
