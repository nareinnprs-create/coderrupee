export type SnoozePreset = "30m" | "1h" | "3h" | "tomorrow"

const MINUTE = 60_000
const HOUR = 60 * MINUTE

/** When a preset snooze ends. "tomorrow" is 09:00 local time on the next calendar day. */
export function snoozeUntil(preset: SnoozePreset, now = Date.now()) {
  if (preset === "30m") return now + 30 * MINUTE
  if (preset === "1h") return now + HOUR
  if (preset === "3h") return now + 3 * HOUR

  const next = new Date(now)
  next.setDate(next.getDate() + 1)
  next.setHours(9, 0, 0, 0)

  return next.getTime()
}

export function isSnoozed(snoozed: Readonly<Record<string, number>>, key: string, now = Date.now()) {
  const until = snoozed[key]

  return until !== undefined && until > now
}

export function pruneSnoozed<T extends { until: number }>(
  snoozed: Readonly<Record<string, T>>,
  now = Date.now(),
): Record<string, T> {
  return Object.fromEntries(Object.entries(snoozed).filter(([, entry]) => entry.until > now))
}

/** The earliest expiry after `now`, or undefined when nothing waits. */
export function nextSnoozeExpiry(snoozed: Readonly<Record<string, { until: number }>>, now = Date.now()) {
  let next: number | undefined

  for (const entry of Object.values(snoozed)) {
    if (entry.until <= now) continue
    if (next === undefined || entry.until < next) next = entry.until
  }

  return next
}

export function expiredSnoozes<T extends { until: number }>(
  snoozed: Readonly<Record<string, T>>,
  now = Date.now(),
): [string, T][] {
  return Object.entries(snoozed).filter(([, entry]) => entry.until <= now)
}
