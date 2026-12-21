import type { Platform } from "@/runtime/platform/platform"

export function clampBadgeCount(value: number) {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.floor(value))
}

export function totalBadgeCount(counts: Iterable<number>) {
  let total = 0

  for (const count of counts) total += clampBadgeCount(count)

  return total
}

/** Aggregates per-server attention counts into one taskbar/dock badge. */
export function createBadgeTracker(platform: Pick<Platform, "setBadgeCount">) {
  const counts = new Map<string, number>()
  let last = 0

  const push = () => {
    const total = totalBadgeCount(counts.values())

    if (total === last) return
    last = total
    void Promise.resolve(platform.setBadgeCount?.(total)).catch(() => undefined)
  }

  return {
    set(key: string, count: number) {
      const next = clampBadgeCount(count)

      if ((counts.get(key) ?? 0) === next) return
      counts.set(key, next)
      push()
    },
    clear(key: string) {
      if (!counts.delete(key)) return
      push()
    },
  }
}
