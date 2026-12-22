import { describe, expect, test } from "bun:test"
import {
  attentionBehavior,
  clampBadgeCount,
  clampProgress,
  overlayDescription,
  overlaySpec,
  taskbarProgressSpec,
  thumbarButtonSpecs,
  validDragPath,
} from "./taskbar"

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

  test("describes overlay visibility separately from its count text", () => {
    expect(overlaySpec(0)).toEqual({ visible: false, description: "" })
    expect(overlaySpec(3)).toEqual({ visible: true, description: "3" })
    expect(overlaySpec("bad")).toEqual({ visible: false, description: "" })
  })
})

describe("taskbar progress helpers", () => {
  test("clamps fractions and treats missing or negative values as removed", () => {
    expect(clampProgress(0)).toBe(0)
    expect(clampProgress(0.42)).toBe(0.42)
    expect(clampProgress(1.7)).toBe(1)
    expect(clampProgress(-0.1)).toBe(-1)
    expect(clampProgress(undefined)).toBe(-1)
    expect(clampProgress(null)).toBe(-1)
    expect(clampProgress("")).toBe(-1)
    expect(clampProgress("nope")).toBe(-1)
  })

  test("selects normal, paused, error, indeterminate, and none modes", () => {
    expect(taskbarProgressSpec(0.5)).toEqual({ value: 0.5, mode: "normal" })
    expect(taskbarProgressSpec(0.5, { paused: true })).toEqual({ value: 0.5, mode: "paused" })
    expect(taskbarProgressSpec(0.5, { error: true })).toEqual({ value: 0.5, mode: "error" })
    expect(taskbarProgressSpec(undefined, { indeterminate: true })).toEqual({ value: 2, mode: "indeterminate" })
    expect(taskbarProgressSpec(undefined)).toEqual({ value: -1, mode: "none" })
  })
})

describe("taskbar attention behavior", () => {
  test("flashes only an unfocused background window on Windows and Linux", () => {
    expect(attentionBehavior({ platform: "win32", hasWindow: true, focused: false, destroyed: false })).toBe("flash")
    expect(attentionBehavior({ platform: "win32", hasWindow: true, focused: true, destroyed: false })).toBe("none")
    expect(attentionBehavior({ platform: "linux", hasWindow: false, focused: false, destroyed: false })).toBe("none")
    expect(attentionBehavior({ platform: "darwin", hasWindow: true, focused: false, destroyed: false })).toBe(
      "dock-bounce",
    )
  })
})

describe("thumbnail toolbar specs", () => {
  test("exposes branded new session, new window, and settings buttons with labels", () => {
    expect(
      thumbarButtonSpecs({ newSession: "New Session", newWindow: "New Window", settings: "Settings" }),
    ).toEqual([
      { id: "newSession", label: "New Session", iconFile: "thumbar-new-session.png" },
      { id: "newWindow", label: "New Window", iconFile: "thumbar-new-window.png" },
      { id: "settings", label: "Settings", iconFile: "thumbar-settings.png" },
    ])
  })
})
