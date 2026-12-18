import { afterEach, describe, expect, test } from "bun:test"
import { openGesture, releaseOpenGesture, retainOpenGesture } from "./overlay-focus"

describe("overlay focus gesture", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "window")

  afterEach(() => {
    if (original) Object.defineProperty(globalThis, "window", original)
    else Reflect.deleteProperty(globalThis, "window")
  })

  test("listens only while an overlay holds the gesture tracker", () => {
    const events = new Set<string>()
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        addEventListener: (type: string) => events.add(type),
        removeEventListener: (type: string) => events.delete(type),
      },
    })

    retainOpenGesture()
    retainOpenGesture()
    expect([...events].sort()).toEqual(["click", "keydown", "pointerdown"])
    expect(openGesture()).toBe("none")

    releaseOpenGesture()
    expect(events.size).toBe(3)

    releaseOpenGesture()
    expect(events.size).toBe(0)
  })
})
