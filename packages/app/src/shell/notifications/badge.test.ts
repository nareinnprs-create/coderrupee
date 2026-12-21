import { describe, expect, test } from "bun:test"
import { clampBadgeCount, createBadgeTracker, totalBadgeCount } from "./badge"

describe("taskbar badge tracker", () => {
  test("clamps and totals counts", () => {
    expect(clampBadgeCount(-3)).toBe(0)
    expect(clampBadgeCount(2.9)).toBe(2)
    expect(clampBadgeCount(Number.NaN)).toBe(0)
    expect(totalBadgeCount([1, 2, -1, 3.7])).toBe(6)
  })

  test("publishes one total across servers and clears removed servers", () => {
    const published: number[] = []
    const tracker = createBadgeTracker({
      setBadgeCount: (count) => {
        published.push(count)
      },
    })

    tracker.set("a", 2)
    tracker.set("b", 1)
    tracker.set("a", 2)
    tracker.set("b", 0)
    tracker.clear("a")
    expect(published).toEqual([2, 3, 2, 0])
  })
})
