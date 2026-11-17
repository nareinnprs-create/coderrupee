import { describe, expect, test } from "bun:test"
import { activityCalendar } from "../src/util/activity-calendar"

const DAY = 86_400_000

// Monday 2026-11-02 12:00 UTC — the week starts cleanly.
const from = Date.UTC(2026, 10, 2, 12)
const to = from + 14 * DAY

describe("activityCalendar", () => {
  test("aligns weeks to Monday and levels steps within the range", () => {
    const calendar = activityCalendar({
      activity: [
        { date: "2026-11-02", steps: 1 },
        { date: "2026-11-03", steps: 9 },
        { date: "2026-11-04", steps: 4 },
      ],
      from,
      to,
      maxWeeks: 10,
    })

    expect(calendar.weeks[0][0].date).toBe("2026-11-02")
    expect(calendar.weeks[0][0].level).toBe(2)
    expect(calendar.weeks[0][1].level).toBe(4)
    expect(calendar.weeks[0][2].level).toBe(3)
    // Days outside the activity range are empty but in-bounds.
    expect(calendar.weeks[1][0].level).toBe(0)
    expect(calendar.clipped).toBe(false)
  })

  test("clips to maxWeeks and marks out-of-range cells as -1", () => {
    const calendar = activityCalendar({
      activity: [{ date: "2026-11-02", steps: 1 }],
      from,
      to,
      maxWeeks: 1,
    })

    expect(calendar.weeks.length).toBe(1)
    expect(calendar.clipped).toBe(true)
    // 2026-11-08 belongs to the range but was clipped out of the grid.
    expect(calendar.weeks[0][6].level).toBe(-1)
  })
})
