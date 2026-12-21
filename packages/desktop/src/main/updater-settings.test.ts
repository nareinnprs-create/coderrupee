import { describe, expect, test } from "bun:test"
import { createUpdaterSettings, type UpdaterSettings } from "./updater-settings"

function setup(initial?: Record<string, unknown>) {
  const store = new Map<string, unknown>(Object.entries(initial ?? {}))
  const settings = createUpdaterSettings({
    get: (key) => store.get(key),
    set: (key, value) => store.set(key, value),
  })
  return { settings, store }
}

describe("updater settings", () => {
  test("defaults to auto-check on and install-on-quit off", () => {
    expect(setup().settings.get()).toEqual({ autoCheck: true, installOnQuit: false })
  })

  test("reads stored booleans", () => {
    expect(setup({ updaterAutoCheck: false, updaterInstallOnQuit: true }).settings.get()).toEqual({
      autoCheck: false,
      installOnQuit: true,
    })
    expect(setup({ updaterAutoCheck: "no", updaterInstallOnQuit: 1 }).settings.get()).toEqual({
      autoCheck: true,
      installOnQuit: false,
    })
  })

  test("persists changes and notifies subscribers", () => {
    const { settings, store } = setup()
    const seen: UpdaterSettings[] = []
    const unsubscribe = settings.subscribe((value) => seen.push(value))

    settings.setAutoCheck(false)
    settings.setInstallOnQuit(true)
    expect(store.get("updaterAutoCheck")).toBe(false)
    expect(store.get("updaterInstallOnQuit")).toBe(true)
    expect(seen).toEqual([
      { autoCheck: false, installOnQuit: false },
      { autoCheck: false, installOnQuit: true },
    ])

    unsubscribe()
    settings.setAutoCheck(true)
    expect(seen).toHaveLength(2)
  })
})
