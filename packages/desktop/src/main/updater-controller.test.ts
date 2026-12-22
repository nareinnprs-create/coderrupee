import { describe, expect, test } from "bun:test"
import { createUpdaterController, type UpdaterBackend, type UpdaterReadyRecord } from "./updater-controller"

function setup(input?: { currentVersion?: string; ready?: UpdaterReadyRecord }) {
  const calls: string[] = []
  const backend: UpdaterBackend = {
    async checkForUpdates() {
      calls.push("check")
      return { isUpdateAvailable: true, updateInfo: { version: "2.0.0" } }
    },
    async downloadUpdate() {
      calls.push("download")
    },
    quitAndInstall() {
      calls.push("install")
    },
  }
  let ready = input?.ready
  const controller = createUpdaterController({
    enabled: true,
    currentVersion: input?.currentVersion ?? "1.0.0",
    backend,
    persistence: {
      get: () => ready,
      set: (value) => {
        ready = value
      },
      clear: () => {
        ready = undefined
      },
    },
    stop: async () => {
      calls.push("stop")
    },
  })
  return { controller, calls, getReady: () => ready }
}

describe("updater controller", () => {
  test("checks, downloads, persists, and publishes one authoritative ready state", async () => {
    const app = setup()
    const states: ReturnType<typeof app.controller.getState>[] = []
    app.controller.subscribe((state) => states.push(state))

    await app.controller.start()

    expect(app.calls).toEqual(["check", "download"])
    expect(app.getReady()).toEqual({ version: "2.0.0" })
    expect(states.map((state) => state.status)).toEqual(["idle", "checking", "downloading", "ready"])
    expect(app.controller.getState()).toEqual({ status: "ready", version: "2.0.0" })
  })

  test("revalidates a persisted target through the updater cache on launch", async () => {
    const app = setup({ ready: { version: "2.0.0" } })

    await app.controller.start()

    expect(app.calls).toEqual(["check", "download"])
    expect(app.controller.getState()).toEqual({ status: "ready", version: "2.0.0" })
  })

  test("clears a target already installed before checking", async () => {
    const app = setup({ currentVersion: "2.0.0", ready: { version: "2.0.0" } })

    await app.controller.start()

    expect(app.getReady()).toBeUndefined()
    expect(app.calls).toEqual(["check"])
  })

  test("never offers a release that is older than the running version", async () => {
    const calls: string[] = []
    let ready: UpdaterReadyRecord | undefined = { version: "1.2.4" }
    const controller = createUpdaterController({
      enabled: true,
      currentVersion: "2.6.7",
      backend: {
        checkForUpdates: async () => {
          calls.push("check")
          return { isUpdateAvailable: true, updateInfo: { version: "1.2.4" } }
        },
        downloadUpdate: async () => {
          calls.push("download")
        },
        quitAndInstall() {
          calls.push("install")
        },
      },
      persistence: {
        get: () => ready,
        set: (value) => {
          ready = value
        },
        clear: () => {
          ready = undefined
        },
      },
      stop: async () => {},
    })

    await controller.start()

    expect(calls).toEqual(["check"])
    expect(ready).toBeUndefined()
    expect(controller.getState()).toEqual({ status: "up-to-date" })
  })

  test("rejects invalid feed versions and clears stale persisted targets", async () => {
    let ready: UpdaterReadyRecord | undefined = { version: "1.2.4" }
    const controller = createUpdaterController({
      enabled: true,
      currentVersion: "2.6.7",
      backend: {
        checkForUpdates: async () => ({ isUpdateAvailable: true, updateInfo: { version: "not-semver" } }),
        downloadUpdate: async () => {
          throw new Error("must not download")
        },
        quitAndInstall() {},
      },
      persistence: {
        get: () => ready,
        set: (value) => {
          ready = value
        },
        clear: () => {
          ready = undefined
        },
      },
      stop: async () => {},
    })

    await controller.start()

    expect(ready).toBeUndefined()
    expect(controller.getState()).toEqual({ status: "up-to-date" })
  })

  test("coalesces concurrent checks", async () => {
    const app = setup()

    await Promise.all([app.controller.check(), app.controller.check(), app.controller.check()])

    expect(app.calls).toEqual(["check", "download"])
  })

  test("returns to ready when quitAndInstall returns without exiting", async () => {
    const app = setup()
    await app.controller.start()

    await app.controller.install()

    expect(app.calls).toEqual(["check", "download", "stop", "install"])
    expect(app.controller.getState()).toEqual({ status: "ready", version: "2.0.0" })
  })

  test("awaits an async quitAndInstall before publishing ready again", async () => {
    const order: string[] = []
    const controller = createUpdaterController({
      enabled: true,
      currentVersion: "1.0.0",
      backend: {
        checkForUpdates: async () => ({ isUpdateAvailable: true, updateInfo: { version: "2.0.0" } }),
        downloadUpdate: async () => {},
        quitAndInstall: async () => {
          order.push("quit-start")
          await new Promise((resolve) => setTimeout(resolve, 10))
          order.push("quit-end")
        },
      },
      persistence: { get: () => undefined, set() {}, clear() {} },
      stop: async () => {
        order.push("stop")
      },
    })
    await controller.start()
    controller.subscribe((state) => {
      if (state.status === "ready" && order.includes("quit-end")) order.push("ready")
    })

    await controller.install()

    expect(order).toEqual(["stop", "quit-start", "quit-end", "ready"])
  })

  test("returns to ready when installation cannot start", async () => {
    const app = setup()
    await app.controller.start()

    const failed = createUpdaterController({
      enabled: true,
      currentVersion: "1.0.0",
      backend: {
        checkForUpdates: async () => ({ isUpdateAvailable: true, updateInfo: { version: "2.0.0" } }),
        downloadUpdate: async () => {},
        quitAndInstall() {},
      },
      persistence: { get: () => undefined, set() {}, clear() {} },
      stop: async () => {
        throw new Error("stop failed")
      },
    })
    await failed.start()

    await expect(failed.install()).rejects.toThrow("stop failed")
    expect(failed.getState()).toEqual({ status: "ready", version: "2.0.0" })
  })
})
