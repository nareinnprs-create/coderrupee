import { describe, expect, mock, test } from "bun:test"

// `migrate.ts` imports electron and electron-log at module load; neither is available under `bun test`.
mock.module("electron", () => ({ app: { isPackaged: false, getPath: () => "" }, default: {} }))
mock.module("electron-log/main.js", () => ({ default: { log: () => {}, warn: () => {} } }))

const { migrateValues, storeNameFor } = await import("./migrate")

function memoryStore(initial: Record<string, unknown> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    data,
    has: (key: string) => data.has(key),
    set: (key: string, value: unknown) => void data.set(key, value),
  }
}

describe("tauri upgrade path", () => {
  test("maps the settings store and keeps every other .dat filename as its store name", () => {
    expect(storeNameFor("coderrupee.settings.dat")).toBe("coderrupee.settings")
    expect(storeNameFor("coderrupee.global.dat")).toBe("coderrupee.global.dat")
    expect(storeNameFor("default.dat")).toBe("default.dat")
    expect(storeNameFor("coderrupee.window.abc.dat")).toBe("coderrupee.window.abc.dat")
  })

  test("carries v1.2.4 userData forward without overwriting values set since the upgrade", () => {
    const store = memoryStore({ closeToTrayEnabled: false })

    expect(
      migrateValues(
        {
          closeToTrayEnabled: true,
          defaultServerUrl: "http://127.0.0.1:4096",
          firstLaunchOnboardingComplete: true,
        },
        store,
      ),
    ).toEqual({ migrated: ["defaultServerUrl", "firstLaunchOnboardingComplete"], skipped: ["closeToTrayEnabled"] })

    expect(Object.fromEntries(store.data)).toEqual({
      closeToTrayEnabled: false,
      defaultServerUrl: "http://127.0.0.1:4096",
      firstLaunchOnboardingComplete: true,
    })
  })

  test("keeps theme and layout keys of a legacy global store verbatim", () => {
    const store = memoryStore()
    const legacy = {
      "opencode-theme-id": "coderrupee",
      "opencode-color-scheme": "dark",
      "settings.v3": '{"general":{"newLayoutDesigns":true}}',
    }

    expect(migrateValues(legacy, store)).toEqual({
      migrated: Object.keys(legacy),
      skipped: [],
    })
    expect(Object.fromEntries(store.data)).toEqual(legacy)
  })

  test("an already-migrated store only reports skips", () => {
    const store = memoryStore({ defaultServerUrl: "http://127.0.0.1:4096" })

    expect(migrateValues({ defaultServerUrl: "http://old:4096" }, store)).toEqual({
      migrated: [],
      skipped: ["defaultServerUrl"],
    })
    expect(store.data.get("defaultServerUrl")).toBe("http://127.0.0.1:4096")
  })
})
