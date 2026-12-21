import { describe, expect, test } from "bun:test"
import { createKeepRunningInBackgroundSetting } from "./background-settings"

function setup(initial?: unknown) {
  const store = new Map<string, unknown>()
  if (initial !== undefined) store.set("keepRunningInBackground", initial)
  const setting = createKeepRunningInBackgroundSetting({
    get: (key) => store.get(key),
    set: (key, value) => store.set(key, value),
  })
  return { setting, store }
}

describe("keep-running-in-background setting", () => {
  test("defaults to off and only accepts stored true", () => {
    expect(setup().setting.get()).toBe(false)
    expect(setup(true).setting.get()).toBe(true)
    expect(setup("true").setting.get()).toBe(false)
  })

  test("writes the boolean through to the store", () => {
    const { setting, store } = setup()
    setting.set(true)
    expect(store.get("keepRunningInBackground")).toBe(true)
    expect(setting.get()).toBe(true)
  })
})
