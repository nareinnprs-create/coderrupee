import { createSignal } from "solid-js"

export type TimelinePreferenceKey = "readable" | "smooth" | "iconTiles" | "findPreviews"

export type TimelinePreferences = Record<TimelinePreferenceKey, boolean>

export const TIMELINE_PREFERENCES_KEY = "coderrupee.timeline.preferences"

export const defaultTimelinePreferences: TimelinePreferences = {
  readable: false,
  smooth: false,
  iconTiles: false,
  findPreviews: false,
}

const keys: readonly TimelinePreferenceKey[] = ["readable", "smooth", "iconTiles", "findPreviews"]

export function parseTimelinePreferences(raw: string | null | undefined): TimelinePreferences {
  if (!raw) return { ...defaultTimelinePreferences }

  try {
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== "object" || Array.isArray(value)) return { ...defaultTimelinePreferences }

    const record = value as Record<string, unknown>
    return Object.fromEntries(
      keys.map((key) => [key, typeof record[key] === "boolean" ? record[key] : defaultTimelinePreferences[key]]),
    ) as TimelinePreferences
  } catch {
    return { ...defaultTimelinePreferences }
  }
}

function read(): TimelinePreferences {
  if (typeof localStorage !== "object") return { ...defaultTimelinePreferences }
  return parseTimelinePreferences(localStorage.getItem(TIMELINE_PREFERENCES_KEY))
}

const [preferences, setPreferences] = createSignal<TimelinePreferences>(read())

export function timelinePreferences() {
  return preferences()
}

export function useTimelinePreferences() {
  return {
    preferences,
    set(key: TimelinePreferenceKey, value: boolean) {
      const next = { ...preferences(), [key]: value }
      setPreferences(next)

      if (typeof localStorage !== "object") return

      try {
        localStorage.setItem(TIMELINE_PREFERENCES_KEY, JSON.stringify(next))
      } catch {
        // Storage can be unavailable or full; the in-memory toggle still applies for this window.
      }
    },
  }
}
