import { describe, expect, test } from "bun:test"
import {
  defaultTimelinePreferences,
  parseTimelinePreferences,
  TIMELINE_PREFERENCES_KEY,
  useTimelinePreferences,
} from "./preferences"

describe("timeline preferences", () => {
  test("defaults malformed storage to all off", () => {
    expect(parseTimelinePreferences(null)).toEqual(defaultTimelinePreferences)
    expect(parseTimelinePreferences("not json")).toEqual(defaultTimelinePreferences)
    expect(parseTimelinePreferences("[]")).toEqual(defaultTimelinePreferences)
    expect(parseTimelinePreferences('{"readable":"yes","smooth":true}')).toEqual({
      ...defaultTimelinePreferences,
      smooth: true,
    })
  })

  test("persists toggles in localStorage", () => {
    localStorage.removeItem(TIMELINE_PREFERENCES_KEY)
    const store = useTimelinePreferences()

    store.set("readable", true)
    store.set("findPreviews", true)

    expect(store.preferences()).toEqual({ ...defaultTimelinePreferences, readable: true, findPreviews: true })
    expect(parseTimelinePreferences(localStorage.getItem(TIMELINE_PREFERENCES_KEY))).toEqual(store.preferences())

    store.set("readable", false)
    store.set("findPreviews", false)
    localStorage.removeItem(TIMELINE_PREFERENCES_KEY)
  })
})
