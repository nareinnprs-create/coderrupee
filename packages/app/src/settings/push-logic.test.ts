import { expect, test } from "bun:test"
import { localDeviceName, mergePushDevices, pushPaused } from "./push-logic"

test("paused or pausedUntil in the future suppresses notifications", () => {
  const now = 10_000

  expect(pushPaused({ paused: true }, now)).toBe(true)
  expect(pushPaused({ paused: false, pausedUntil: now + 1 }, now)).toBe(true)
  expect(pushPaused({ paused: false, pausedUntil: now }, now)).toBe(false)
  expect(pushPaused({ paused: false, pausedUntil: now - 1 }, now)).toBe(false)
  expect(pushPaused({ paused: false }, now)).toBe(false)
})

test("merges server and local device registries, preferring local metadata", () => {
  const merged = mergePushDevices(
    [
      { id: "d2", name: "Phone" },
      { id: "d1", name: "Laptop" },
    ],
    [{ id: "d1", name: "This laptop", platform: "desktop", lastSeenAt: 50 }],
  )

  expect(merged).toEqual([
    { id: "d2", name: "Phone", local: false },
    { id: "d1", name: "This laptop", platform: "desktop", lastSeenAt: 50, local: true },
  ])
  expect(localDeviceName("desktop", "windows")).toBe("desktop (windows)")
  expect(localDeviceName("web", undefined)).toBe("web")
})
