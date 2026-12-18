import { describe, expect, test } from "bun:test"
import { installFocusRescue } from "./focus-rescue"

describe("focus rescue", () => {
  test("listeners stay installed until the last caller releases", () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, "document")
    const events = new Set<string>()
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        addEventListener: (type: string) => events.add(type),
        removeEventListener: (type: string) => events.delete(type),
      },
    })

    try {
      const releaseFirst = installFocusRescue()
      const releaseSecond = installFocusRescue()
      expect([...events].sort()).toEqual(["focusin", "keydown", "pointerdown"])

      releaseFirst()
      expect(events.size).toBe(3)

      releaseSecond()
      expect(events.size).toBe(0)
    } finally {
      if (original) Object.defineProperty(globalThis, "document", original)
      else Reflect.deleteProperty(globalThis, "document")
    }
  })
})
