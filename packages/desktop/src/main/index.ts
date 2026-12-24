import { randomUUID } from "node:crypto"
import { mkdirSync, rmSync } from "node:fs"
import * as http from "node:http"
import { createServer } from "node:net"
import { homedir, tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { getCACertificates, setDefaultCACertificates } from "node:tls"
import type { Event } from "electron"
import { app, BrowserWindow } from "electron"

import { Deferred, Effect, Fiber } from "effect"
import contextMenu from "electron-context-menu"

import type { ServerReadyData } from "../preload/types"
import { checkAppExists, resolveAppPath } from "./apps"
import { CHANNEL, UNSIGNED_BUILD } from "./constants"
import { normalizeDeepLink, parseDeepLinksFromArgv } from "./deep-links"
import { parseStartupActions } from "./startup-commands"
import { registerIpcHandlers, sendDeepLinks, sendMenuCommand } from "./ipc"
import { forwardInitializationFailure } from "./initialization"
import { exportDebugLogs, initCrashReporter, initLogging, startNetLog, write as writeLog } from "./logging"
import { createMenu } from "./menu"
import {
  createTray,
  destroyTray,
  getCloseToTrayEnabled,
  getKeepRunningInBackground,
  rebuildTrayMenu,
} from "./tray"
import {
  finishFirstLaunchOnboarding,
  initializeOldLayoutEligibility,
  isFirstLaunchOnboardingPending,
  isOldLayoutEligible,
} from "./onboarding"
import {
  getDefaultServerUrl,
  preferAppEnv,
  setDefaultServerUrl,
  spawnLocalServer,
  type SidecarListener,
} from "./server"
import {
  installUnsignedUpdateOnQuit,
  setAutoUpdaterInstallOnQuit,
  setupAutoUpdater,
  showUpdaterDialog,
} from "./updater"
import { createUpdaterSettings, type UpdaterSettings } from "./updater-settings"
import { restoreJumpList } from "./jump-list"
import { safeWebContentsURL } from "./window-state"
import { reconcileUpdateTransaction } from "./updater-transaction"
import { applyThumbarButtons, syncTaskbarWindow } from "./taskbar"
import {
  createMainWindow,
  getLastFocusedWindow,
  registerRendererProtocol,
  setRelaunchHandler,
  setAppQuitting,
  setBackgroundColor,
  setDockIcon,
  restoreMainWindows,
} from "./windows"
import { createWslServersController } from "./wsl/servers"
import { registerWslIpcHandlers } from "./wsl/ipc"
import { startToolRuntime } from "./tool-runtime-start"
import { spawnWslSidecar } from "./wsl/sidecar"
import { migrate } from "./migrate"
import { migrateDevProfile } from "./profile-migration"
import { ensureInstallManifest } from "./install-manifest"
import { parseInstallAction, runInstallAction, type InstallAction } from "./install-actions"
import { appCacheRoot, cleanupStaleUpdaterCache, readUpdaterCacheDirName } from "./updater-cleanup"
import { isNewerVersion } from "./version"
import { cleanupStoreFiles } from "./store-cleanup"
import { startBackgroundCli } from "./background-cli"
import { setNativeTranslations } from "./native-translations"
import { createSidecarSupervisor } from "./sidecar-supervisor"
import { getStore } from "./store"
import { CRASH_REPORTS_ENABLED_KEY } from "./store-keys"
import { installCrashHandlers } from "./crash"

const APP_NAMES: Record<string, string> = {
  dev: "CoderRupee Dev",
  beta: "CoderRupee Beta",
  prod: "CoderRupee",
}
const APP_IDS: Record<string, string> = {
  dev: "ai.coderrupee.desktop.dev",
  beta: "ai.coderrupee.desktop.beta",
  prod: "ai.coderrupee.desktop",
}
const TEST_ONBOARDING = process.env.CODERRUPEE_TEST_ONBOARDING === "1"
// v1 (in-asar Electron utilityProcess) stays the default; v2 (bundled CLI background service) is opt-in.
const SIDECAR_VERSION = process.env.CODERRUPEE_SIDECAR_V2 === "1" ? "v2" : "v1"
const DEV_APP_ID = "ai.coderrupee.desktop.dev"
const jsCallStackFeature = "DocumentPolicyIncludeJSCallStacksInCrashReports"
const DISPLAY_BACKEND_KEY = "displayBackend"
type DisplayBackend = "wayland" | "auto"

function isDisplayBackend(value: unknown): value is DisplayBackend {
  return value === "wayland" || value === "auto"
}

function currentAppId() {
  return app.isPackaged ? APP_IDS[CHANNEL]! : DEV_APP_ID
}

function readyVersionOf(record: unknown) {
  if (!record || typeof record !== "object" || !("version" in record)) return undefined
  return typeof record.version === "string" ? record.version : undefined
}

function appDataDir() {
  try {
    return app.getPath("appData")
  } catch {
    if (process.platform === "win32") return process.env.APPDATA ?? join(homedir(), "AppData", "Roaming")
    return join(homedir(), ".config")
  }
}

// --uninstall / --apply-update run before single-instance lock, window creation, and sidecars.
function runStartupInstallAction(action: InstallAction) {
  try {
    const result = runInstallAction(action, {
      userDataPath: join(appDataDir(), currentAppId()),
      exePath: process.execPath,
      productName: app.isPackaged ? APP_NAMES[CHANNEL]! : APP_NAMES.dev!,
    })
    console.log(`[coderrupee] install action ${action.type} spawned ${result.target}`)
    return true
  } catch (error) {
    console.error(
      `[coderrupee] install action ${action.type} failed: ${error instanceof Error ? error.message : String(error)}`,
    )
    return false
  }
}

function getDisplayBackend(): DisplayBackend | null {
  const value = getStore().get<string>(DISPLAY_BACKEND_KEY)
  return isDisplayBackend(value) ? value : null
}

// Chromium switches must be set before app ready, so a backend change takes
// effect on the relaunch triggered by setDisplayBackend (registered in main).
function applyDisplayBackendSwitch() {
  if (process.platform === "linux" && getDisplayBackend() === "wayland") {
    app.commandLine.appendSwitch("ozone-platform-hint", "auto")
  }
}

let logger: ReturnType<typeof initLogging>
let server: SidecarListener | null = null
let sidecarSupervisor: ReturnType<typeof createSidecarSupervisor> | undefined
let backgroundCli: { isRunning: () => Promise<boolean>; stop: () => Promise<void> } | undefined
let backgroundCliData: Awaited<ReturnType<typeof startBackgroundCli>> | undefined
let backgroundCliPoll: NodeJS.Timeout | undefined
let quitting = false
let installOnQuitTriggered = false
const pendingDeepLinks: string[] = []
const pendingMenuCommands: string[] = []

function useEnvProxy() {
  try {
    // Electron 41.2 runs Node 24.14.1; latest @types/node@24 is 24.12.2.
    ;(http as any).setGlobalProxyFromEnv()
  } catch (error) {
    logger.warn("failed to load proxy environment", error)
  }
}

function emitDeepLinks(urls: string[]) {
  if (urls.length === 0) return
  pendingDeepLinks.push(...urls)
  const win = getLastFocusedWindow()
  if (win) sendDeepLinks(win, urls)
}

function emitMenuCommand(id: string) {
  const win = getLastFocusedWindow()
  if (win) {
    sendMenuCommand(win, id)

    return
  }
  pendingMenuCommands.push(id)
}

async function killSidecar() {
  sidecarSupervisor?.stop()
  if (backgroundCliPoll) {
    clearInterval(backgroundCliPoll)
    backgroundCliPoll = undefined
  }
  const currentBackgroundCli = backgroundCli
  backgroundCli = undefined
  backgroundCliData = undefined
  await currentBackgroundCli?.stop().catch(() => undefined)
  if (!server) return
  const current = server
  server = null
  await current.stop()
}

function ensureLoopbackNoProxy() {
  const loopback = ["127.0.0.1", "localhost", "::1"]
  const upsert = (key: string) => {
    const items = (process.env[key] ?? "")
      .split(",")
      .map((value: string) => value.trim())
      .filter((value: string) => Boolean(value))

    for (const host of loopback) {
      if (items.some((value: string) => value.toLowerCase() === host)) continue
      items.push(host)
    }

    process.env[key] = items.join(",")
  }

  upsert("NO_PROXY")
  upsert("no_proxy")
}

const main = Effect.gen(function* () {
  contextMenu({ showSaveImageAs: true, showLookUpSelection: false, showSearchWithGoogle: false })

  // on macOS apps run in `/` which can cause issues with ripgrep
  try {
    process.chdir(homedir())
  } catch {}

  process.env.CODERRUPEE_DISABLE_EMBEDDED_WEB_UI = "true"

  const appId = currentAppId()
  const onboardingTestRoot = ((): string | undefined => {
    if (!TEST_ONBOARDING) return

    const root = join(tmpdir(), `coderrupee-onboarding-${randomUUID()}`)
    rmSync(root, { recursive: true, force: true })
    ;["data", "config", "cache", "state", "desktop", "session"].forEach((dir) =>
      mkdirSync(join(root, dir), { recursive: true }),
    )
    process.env.CODERRUPEE_DB = ":memory:"
    process.env.XDG_DATA_HOME = join(root, "data")
    process.env.XDG_CONFIG_HOME = join(root, "config")
    process.env.XDG_CACHE_HOME = join(root, "cache")
    process.env.XDG_STATE_HOME = join(root, "state")
    return root
  })()
  app.setName(app.isPackaged ? APP_NAMES[CHANNEL] : "CoderRupee Dev")
  app.setAppUserModelId(appId)
  app.setPath(
    "userData",
    onboardingTestRoot ? join(onboardingTestRoot, "desktop") : join(app.getPath("appData"), appId),
  )
  if (onboardingTestRoot) app.setPath("sessionData", join(onboardingTestRoot, "session"))
  let profileMigration: ReturnType<typeof migrateDevProfile> | undefined
  let installManifestUpdated = false
  let profileError: string | undefined
  let manifestError: string | undefined
  try {
    if (!onboardingTestRoot) {
      profileMigration = migrateDevProfile({
        channel: CHANNEL,
        packaged: app.isPackaged,
        userDataPath: app.getPath("userData"),
        devUserDataPath: join(app.getPath("appData"), DEV_APP_ID),
      })
    }
  } catch (error) {
    profileError = error instanceof Error ? error.message : String(error)
  }
  try {
    // Windows install root is writable and matches the NSIS-written manifest; on macOS the
    // app bundle is sealed (and read-only on Linux AppImage), so do not write inside it.
    installManifestUpdated =
      process.platform === "win32" &&
      ensureInstallManifest({
        packaged: app.isPackaged,
        channel: CHANNEL,
        root: dirname(process.execPath),
      })
  } catch (error) {
    manifestError = error instanceof Error ? error.message : String(error)
  }
  initializeOldLayoutEligibility(app.getPath("userData"))
  logger = initLogging()
  if (profileMigration?.status === "migrated") logger.log("dev profile migrated to prod profile", profileMigration)
  if (profileError) logger.warn("dev profile migration failed", { error: profileError })
  if (installManifestUpdated) logger.log("install manifest written", { root: dirname(process.execPath) })
  if (manifestError) logger.warn("install manifest write failed", { error: manifestError })
  initCrashReporter()
  const crashReportsEnabled = () =>
    process.env.CODERRUPEE_CRASH_REPORTS === "1" || getStore().get(CRASH_REPORTS_ENABLED_KEY) === true
  installCrashHandlers({
    dir: join(app.getPath("userData"), "crashes"),
    version: app.getVersion(),
    enabled: crashReportsEnabled,
    write: (message, extra) => writeLog("crash", message, { extra }),
  })
  const transaction = yield* Effect.promise(() =>
    reconcileUpdateTransaction({ userDataPath: app.getPath("userData"), currentVersion: app.getVersion() }).catch(
      (error) => {
        logger.log("update transaction reconcile failed", { error: String(error) })
        return { status: "none" as const }
      },
    ),
  )
  if (transaction.status !== "none") logger.log("update transaction reconciled", transaction)

  const wslServers = createWslServersController(
    app.getVersion(),
    async (distro) => {
      logger.log("spawning wsl sidecar", { distro })
      return spawnWslSidecar(distro, {
        onLine: (line) => logger.log("wsl sidecar", { distro, stream: line.stream, text: line.text }),
      })
    },
    {
      logger: {
        log: (message, meta) => logger.log(message, meta),
        error: (message, meta) => logger.error(message, meta),
      },
    },
  )
  const stopSidecars = async () => {
    await killSidecar()
    wslServers.stopAll()
  }
  const relaunch = () => {
    setAppQuitting()
    void stopSidecars().finally(() => {
      app.relaunch()
      app.quit()
    })
  }

  try {
    setDefaultCACertificates([...new Set([...getCACertificates("default"), ...getCACertificates("system")])])
  } catch (error) {
    logger.warn("failed to load system certificates", error)
  }

  logger.log("app starting", {
    version: app.getVersion(),
    packaged: app.isPackaged,
    channel: CHANNEL,
    unsigned: UNSIGNED_BUILD,
    userData: app.getPath("userData"),
    onboardingTest: Boolean(onboardingTestRoot),
  })

  ensureLoopbackNoProxy()
  useEnvProxy()
  app.commandLine.appendSwitch("proxy-bypass-list", "<-loopback>")
  applyDisplayBackendSwitch()
  const features = app.commandLine.getSwitchValue("enable-features")
  app.commandLine.appendSwitch("enable-features", features ? `${jsCallStackFeature},${features}` : jsCallStackFeature)
  if (!app.isPackaged) app.commandLine.appendSwitch("remote-debugging-port", "9222")

  if (!app.requestSingleInstanceLock()) {
    app.quit()
    return
  }

  const shellEnv = preferAppEnv(app.getPath("userData"))

  app.on("second-instance", (_event: Event, argv: string[]) => {
    const installAction = parseInstallAction(argv)
    if (installAction) {
      void Promise.resolve(runStartupInstallAction(installAction)).finally(() => app.quit())
      return
    }
    const urls = parseDeepLinksFromArgv(argv)
    if (urls.length) {
      logger.log("deep link received via second-instance", { urls })
      emitDeepLinks(urls)
    }
    const startup = parseStartupActions(argv)
    if (startup.quit) {
      app.quit()
      return
    }
    if (startup.newWindow) createMainWindow()
    const win = getLastFocusedWindow()
    if (win) {
      win.show()
      win.focus()
    }
    for (const id of startup.commands) emitMenuCommand(id)
  })

  app.on("open-url", (event: Event, url: string) => {
    event.preventDefault()
    logger.log("deep link received via open-url", { url })
    const normalized = normalizeDeepLink(url)
    if (normalized) emitDeepLinks([normalized])
  })

  app.on("before-quit", () => {
    quitting = true
    setAppQuitting()
    void stopSidecars()
  })

  app.on("will-quit", () => {
    setAppQuitting()
    void stopSidecars()
  })

  app.on("child-process-gone", (_event, details) => {
    writeLog("utility", "child process gone", { details }, "error")
  })

  app.on("render-process-gone", (_event, webContents, details) => {
    writeLog("window", "app render process gone", { url: safeWebContentsURL(webContents), details }, "error")
  })

  setRelaunchHandler(() => {
    relaunch()
  })

  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.on(signal, () => {
      setAppQuitting()
      void stopSidecars().finally(() => app.quit())
    })
  }

  const serverReady = Deferred.makeUnsafe<ServerReadyData, unknown>()

  yield* Effect.promise(() => app.whenReady())

  if (!TEST_ONBOARDING) migrate()
  yield* Effect.promise(() => cleanupStoreFiles(app.getPath("userData"))).pipe(
    Effect.tap((result) =>
      Effect.sync(() => {
        if (result.deleted.length === 0) return
        logger.log("cleaned scoped store files", { count: result.deleted.length, scanned: result.scanned })
      }),
    ),
    Effect.catch((error) =>
      Effect.sync(() => {
        logger.warn("failed to clean scoped store files", error)
      }),
    ),
  )
  app.setAsDefaultProtocolClient("coderrupee")
  registerRendererProtocol()
  setDockIcon()
  yield* Effect.promise(() =>
    cleanupStaleUpdaterCache({
      userDataPath: app.getPath("userData"),
      cacheRoot: appCacheRoot(),
      cacheDirName: readUpdaterCacheDirName(join(process.resourcesPath, "app-update.yml")),
      currentVersion: app.getVersion(),
      hasPendingReadyUpdate: isNewerVersion(
        readyVersionOf(getStore("coderrupee.updater").get("ready")),
        app.getVersion(),
      ),
    }),
  ).pipe(
    Effect.tap((result) =>
      Effect.sync(() => {
        if (result.removed.length === 0) return
        logger.log("cleaned stale updater cache", { removed: result.removed })
      }),
    ),
    Effect.catch((error) =>
      Effect.sync(() => {
        logger.warn("failed to clean updater cache", error)
      }),
    ),
  )
  const updaterSettings = createUpdaterSettings({
    get: (key) => getStore().get(key),
    set: (key, value) => getStore().set(key, value),
  })
  const updater = setupAutoUpdater(stopSidecars, { installOnQuit: updaterSettings.get().installOnQuit })
  app.on("before-quit", (event) => {
    if (installOnQuitTriggered || !updaterSettings.get().installOnQuit) return
    if (updater.getState().status !== "ready") return
    installOnQuitTriggered = true
    event.preventDefault()
    const run = UNSIGNED_BUILD ? installUnsignedUpdateOnQuit() : updater.install()
    void run
      .catch((error) => logger.log("update install on quit failed", { error: String(error) }))
      .finally(() => app.quit())
  })
  void restoreJumpList()
  const menuDeps = {
    trigger: (id: string) => {
      const win = getLastFocusedWindow()
      if (win) sendMenuCommand(win, id)
    },
    checkForUpdates: () => void showUpdaterDialog(updater, true),
    relaunch,
  }
  // The tray is the background shell: it owns close-to-tray behavior and can
  // trigger the same renderer commands as the native menu.
  const quitApp = () => {
    quitting = true
    setAppQuitting()
    destroyTray()
    app.quit()
  }
  createTray({
    newSession: () => {
      const win = getLastFocusedWindow()
      win?.show()
      win?.focus()
      menuDeps.trigger("session.new")
    },
    checkForUpdates: menuDeps.checkForUpdates,
    quit: quitApp,
  })
  app.once("will-quit", () => destroyTray())
  app.on("browser-window-created", (_event, win) => {
    let sessionEnding = false
    win.on("session-end", () => {
      sessionEnding = true
    })
    if (process.platform === "win32") {
      void applyThumbarButtons(win, {
        newSession: () => menuDeps.trigger("session.new"),
        newWindow: () => createMainWindow(),
        settings: () => menuDeps.trigger("settings.open"),
      })
      void syncTaskbarWindow(win)
    }
    win.on("focus", () => win.flashFrame(false))
    win.on("show", () => rebuildTrayMenu())
    win.on("hide", () => rebuildTrayMenu())
    win.on("closed", () => rebuildTrayMenu())
    // Close-to-tray: only intercept when a background setting is on and the
    // quit is not already user- or OS-initiated. The default (settings off)
    // still quits exactly as before.
    win.on("close", (event) => {
      if (quitting || sessionEnding || (!getCloseToTrayEnabled() && !getKeepRunningInBackground())) return
      event.preventDefault()
      win.hide()
    })
  })
  yield* Effect.promise(() =>
    registerIpcHandlers({
    killSidecar: () => killSidecar(),
    relaunch,
    awaitInitialization: Effect.fnUntraced(
      function* () {
        logger.log("awaiting server ready")
        const res = yield* Deferred.await(serverReady)
        logger.log("server ready", { url: res.url })
        return res
      },
      (e) => Effect.runPromise(e),
    ),
    consumeInitialDeepLinks: () => pendingDeepLinks.splice(0),
    consumeInitialMenuCommands: () => pendingMenuCommands.splice(0),
    getDefaultServerUrl: () => getDefaultServerUrl(),
    setDefaultServerUrl: (url) => setDefaultServerUrl(url),
    isFirstLaunchOnboardingPending,
    finishFirstLaunchOnboarding,
    isOldLayoutEligible,
    getDisplayBackend: async () => getDisplayBackend(),
    setDisplayBackend: async (backend) => {
      if (isDisplayBackend(backend)) getStore().set(DISPLAY_BACKEND_KEY, backend)
      else getStore().delete(DISPLAY_BACKEND_KEY)
      relaunch()
    },
    checkAppExists: (appName) => checkAppExists(appName),
    resolveAppPath: async (appName) => resolveAppPath(appName),
    updater,
    updaterSettings,
    showUpdater: () => showUpdaterDialog(updater, true),
    setBackgroundColor: (color) => setBackgroundColor(color),
    exportDebugLogs: () => exportDebugLogs(),
    recordFatalRendererError: (error) => writeLog("renderer", "fatal renderer error", { ...error }, "error"),
    setNativeTranslations: (bundle) => {
      if (setNativeTranslations(bundle)) {
        createMenu(menuDeps)
        rebuildTrayMenu()
      }
    },
  }))
  registerWslIpcHandlers(wslServers)
  let updateTimer: NodeJS.Timeout | undefined
  const startUpdateTimer = () => {
    if (updateTimer) return
    updateTimer = setInterval(() => void updater.check(), 10 * 60 * 1000)
    updateTimer.unref()
  }
  const stopUpdateTimer = () => {
    if (!updateTimer) return
    clearInterval(updateTimer)
    updateTimer = undefined
  }
  const syncUpdaterSettings = (settings: UpdaterSettings) => {
    setAutoUpdaterInstallOnQuit(settings.installOnQuit)
    if (!settings.autoCheck) {
      stopUpdateTimer()
      return
    }
    if (updateTimer) return
    startUpdateTimer()
    if (updater.getState().status === "idle") void updater.check()
  }
  if (updaterSettings.get().autoCheck) {
    void updater.start()
    startUpdateTimer()
  }
  updaterSettings.subscribe(syncUpdaterSettings)
  app.once("will-quit", stopUpdateTimer)
  yield* Effect.promise(() => startNetLog()).pipe(
    Effect.catch((error) =>
      Effect.sync(() => {
        logger.warn("failed to start net log", error)
      }),
    ),
  )

  const loadingTask = yield* Effect.gen(function* () {
    logger.log("sidecar connection started", { version: SIDECAR_VERSION })

    ensureLoopbackNoProxy()
    useEnvProxy()

    if (SIDECAR_VERSION === "v2") {
      logger.log("spawning v2 sidecar")
      sidecarSupervisor = createSidecarSupervisor({
        start: async () => {
          backgroundCliData = await startBackgroundCli(logger, shellEnv?.XDG_STATE_HOME)
          backgroundCli = backgroundCliData
          if (!backgroundCliPoll) {
            backgroundCliPoll = setInterval(() => {
              const current = backgroundCli
              if (!current) return
              void current.isRunning().then((running) => {
                if (!running && !quitting && backgroundCli === current) {
                  backgroundCli = undefined
                  sidecarSupervisor?.notifyExit({ expected: false })
                }
              })
            }, 2_000)
            backgroundCliPoll.unref()
          }
        },
        timers: {
          set: (delay, onFire) => setTimeout(onFire, delay),
          clear: (timer) => clearTimeout(timer as NodeJS.Timeout),
        },
        log: {
          log: (message, meta) => logger.log(message, meta),
          error: (message, meta) => logger.error(message, meta),
        },
      })
      yield* Effect.promise(() => sidecarSupervisor!.start())
      const sidecar = backgroundCliData!
      yield* Deferred.succeed(serverReady, {
        url: sidecar.url,
        username: sidecar.username,
        password: sidecar.password,
      })
      startToolRuntime({
        url: sidecar.url,
        password: sidecar.password,
        log: (message, data) => logger.log(message, data),
      })

      if (process.platform === "win32") {
        void wslServers.initialize().catch((error) => logger.error("wsl server initialization failed", error))
      }

      logger.log("loading task finished")
      return
    }

    const port = yield* Effect.gen(function* () {
      const fromEnv = process.env.CODERRUPEE_PORT
      if (fromEnv) {
        const parsed = Number.parseInt(fromEnv, 10)
        if (!Number.isNaN(parsed)) return parsed
      }

      const res = yield* Deferred.make<number, unknown>()
      const socket = createServer()
      socket.on("error", (e) => Deferred.failSync(res, () => e))
      socket.listen(0, "127.0.0.1", () => {
        const address = socket.address()
        if (typeof address !== "object" || !address) {
          socket.close()
          Deferred.failSync(res, () => new Error("Failed to get port"))
          return
        }
        const port = address.port
        socket.close(() => Effect.runSync(Deferred.succeed(res, port)))
      })

      return yield* Deferred.await(res)
    })
    const hostname = "127.0.0.1"
    const url = `http://${hostname}:${port}`
    const password = randomUUID()

    logger.log("spawning sidecar", { url })
    let health: { wait: Promise<void> } | undefined
    sidecarSupervisor = createSidecarSupervisor({
      start: async () => {
        let ready = false
        const spawned = await spawnLocalServer(hostname, port, password, {
          userDataPath: app.getPath("userData"),
          crashReports: crashReportsEnabled(),
          onStdout: (message) => writeLog("server", "stdout", { message }),
          onStderr: (message) => writeLog("server", "stderr", { message }, "warn"),
          onExit: (code) => {
            writeLog("utility", "sidecar exited", { code }, "warn")
            if (ready) sidecarSupervisor?.notifyExit({ expected: false })
          },
        })
        ready = true
        server = spawned.listener
        health = spawned.health
      },
      timers: {
        set: (delay, onFire) => setTimeout(onFire, delay),
        clear: (timer) => clearTimeout(timer as NodeJS.Timeout),
      },
      log: { log: (message, meta) => logger.log(message, meta), error: (message, meta) => logger.error(message, meta) },
    })
    yield* Effect.promise(() => sidecarSupervisor!.start())
    yield* Deferred.succeed(serverReady, {
      url,
      username: "coderrupee",
      password,
    })

    if (process.platform === "win32") {
      void wslServers.initialize().catch((error) => logger.error("wsl server initialization failed", error))
    }

    yield* Effect.promise(() => health!.wait).pipe(
      Effect.timeout("30 seconds"),
      Effect.catch((e) =>
        Effect.sync(() => {
          logger.error("sidecar health check failed", e.toString())
        }),
      ),
    )

    logger.log("loading task finished")
  }).pipe(forwardInitializationFailure(serverReady), Effect.forkChild)

  // Window creation runs below before awaiting sidecar startup so the renderer boots while the sidecar initializes.

  app.on("window-all-closed", () => {
    if (process.platform === "darwin") return
    if (getCloseToTrayEnabled() || getKeepRunningInBackground()) return
    app.quit()
  })
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length > 0) return
    restoreMainWindows()
  })

  // Cold start: on Windows and Linux the shell passes coderrupee:// urls in
  // argv on first launch (macOS delivers them via open-url instead). Buffer
  // them before window creation so the renderer can consume-initial-deep-links.
  if (process.platform !== "darwin") {
    const coldStartLinks = parseDeepLinksFromArgv(process.argv)
    if (coldStartLinks.length) {
      logger.log("deep link received at cold start", { urls: coldStartLinks })
      emitDeepLinks(coldStartLinks)
    }
  }

  const coldStart = parseStartupActions(process.argv)
  if (coldStart.quit) {
    app.quit()
    return
  }
  if (coldStart.commands.length) {
    logger.log("menu command requested at cold start", { commands: coldStart.commands })
    coldStart.commands.forEach(emitMenuCommand)
  }

  const windows = restoreMainWindows()
  if (coldStart.newWindow) createMainWindow()
  if (windows.length || coldStart.newWindow) createMenu(menuDeps)
  yield* Fiber.await(loadingTask)
})

const startupInstallAction = parseInstallAction(process.argv)
if (startupInstallAction) {
  void Promise.resolve(runStartupInstallAction(startupInstallAction)).then((ok) => app.exit(ok ? 0 : 1))
} else {
  Effect.runFork(main)
}
