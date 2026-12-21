import { describe, expect, test } from "bun:test"
import { clampBadgeCount, overlayDescription, validDragPath } from "./taskbar"

describe("taskbar badge helpers", () => {
  test("clamps counts to non-negative integers", () => {
    expect(clampBadgeCount(3)).toBe(3)
    expect(clampBadgeCount(2.9)).toBe(2)
    expect(clampBadgeCount(-4)).toBe(0)
    expect(clampBadgeCount(Number.NaN)).toBe(0)
    expect(clampBadgeCount("7")).toBe(7)
    expect(clampBadgeCount("nope")).toBe(0)
  })

  test("describes the overlay only when there is a count", () => {
    expect(overlayDescription(0)).toBe("")
    expect(overlayDescription(5)).toBe("5")
  })

  test("accepts only non-empty drag paths", () => {
    expect(validDragPath("C:\\repo\\src\\app.ts")).toBe("C:\\repo\\src\\app.ts")
    expect(validDragPath("  /repo/file.ts  ")).toBe("/repo/file.ts")
    expect(validDragPath("")).toBeUndefined()
    expect(validDragPath("   ")).toBeUndefined()
    expect(validDragPath(3)).toBeUndefined()
  })
})
