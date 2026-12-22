import { spawn } from "node:child_process"
import { chmod } from "node:fs/promises"
import { dirname } from "node:path"
import { app, dialog, Notification, shell } from "electron"
import pkg from "electron-updater"
import { UNSIGNED_BUILD, UPDATER_ENABLED } from "./constants"
import {
  createUpdaterController,
  type UpdaterBackend,
  type UpdaterController,
  type UpdaterReadyRecord,
} from "./updater-controller"
import {
  appendApplyLog,
  beginUpdateApply,
  clearUpdateMarker,
  stageDownload,
  swapStagedFile,
  updatePaths,
} from "./updater-transaction"
import { applyTaskbarProgress } from "./taskbar"
import { getLogger } from "./logging"
import { getStore } from "./store"
import { notificationIconPath, setAppQuitting } from "./windows"
import { nativeT } from "./native-translations"
import { isNewerVersion } from "./version"

const { autoUpdater } = pkg
const key = "ready"
const notifiedKey = "lastNotifiedVersion"

const RELEASE_API = "https://api.github.com/repos/nareinnprs-create/coderrupee/releases/latest"
const RELEASES_PAGE = "https://github.com/nareinnprs-create/coderrupee/releases/latest"

type LatestRelease = {
  tag_name?: string
  assets?: Array<{ name?: string; browser_download_url?: string; digest?: string | null; size?: number }>
}

async function fetchLatestRelease(logger: ReturnType<typeof getLogger>) {
  const response = await fetch(RELEASE_API, {
    headers: { Accept: "application/vnd.github+json" },
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new Error(`GitHub releases responded ${response.status}`)
  return (await response.json()) as LatestRelease
}

// Returns undefined when the latest release is not a newer semver than the running app, so a
// stale feed (for example v1.2.4 while running 2.6.7) can never offer or install a downgrade.
async function fetchLatestVersion(logger: ReturnType<typeof getLogger>, currentVersion: string) {
  const release = await fetchLatestRelease(logger)
  const version = release.tag_name?.replace(/^v/, "")
  if (!version) throw new Error("GitHub releases missing tag_name")
  const newer = isNewerVersion(version, currentVersion)
  logger.log("manual update check", { version, currentVersion, newer })
  return newer ? version : undefined
}

function showUpdateNotification(title: string, body: string, onClick?: () => void) {
  if (!Notification.isSupported()) return
  const notification = new Notification({ title, body, icon: notificationIconPath() })
  if (onClick) {
    notification.on("click", () => {
      notification.close()
      onClick()
    })
  }
  notification.show()
}

// Stage the release asset under userData, verify GitHub's digest and size when
// the release API provides them, and only then hand the file to the OS.
async function stageReleaseAsset(
  logger: ReturnType<typeof getLogger>,
  assetName: string,
  onProgress?: (fraction: number) => void,
) {
  const release = await fetchLatestRelease(logger)
  const version = release.tag_name?.replace(/^v/, "")
  if (!version) throw new Error("GitHub releases missing tag_name")
  if (!isNewerVersion(version, app.getVersion())) {
    throw new Error(`Release ${version} is not newer than installed version ${app.getVersion()}`)
  }
  const asset = release.assets?.find((candidate) => candidate.name === assetName)
  if (!asset?.browser_download_url) throw new Error(`GitHub release missing asset ${assetName}`)

  const userDataPath = app.getPath("userData")
  const expectedDigest = typeof asset.digest === "string" && asset.digest ? asset.digest : undefined
  const expectedSize = typeof asset.size === "number" && asset.size > 0 ? asset.size : undefined
  logger.log("staging update asset", {
    assetName,
    version,
    size: expectedSize,
    verification: expectedDigest ? "checksum" : expectedSize ? "size" : "none",
  })

  const path = await stageDownload({
    url: asset.browser_download_url,
    assetName,
    stagingDir: updatePaths(userDataPath).staging,
    expectedDigest,
    expectedSize,
    onProgress,
  })
  await appendApplyLog(userDataPath, {
    event: expectedDigest ? "download.verified" : "download.staged",
    version,
    assetName,
    digest: expectedDigest ?? null,
  })
  return { path, version, assetName }
}

// Unsigned release artifacts carry no code signature, so electron-updater
// cannot stage them: stage, verify, and hand the release asset to the OS.
async function installUnsignedUpdate(logger: ReturnType<typeof getLogger>) {
  const platform = process.platform === "win32" ? "win" : process.platform === "darwin" ? "mac" : "linux"
  const assetName = `coderrupee-desktop-${platform}-${process.arch}.${platform === "win" ? "exe" : platform === "mac" ? "dmg" : "AppImage"}`
  const staged = await stageReleaseAsset(logger, assetName, (fraction) => {
    void applyTaskbarProgress(fraction)
  }).finally(() => applyTaskbarProgress(-1).catch(() => undefined))
  const version = staged.version
  const userDataPath = app.getPath("userData")

  if (process.platform === "win32") {
    await beginUpdateApply({
      userDataPath,
      targetVersion: staged.version,
      previousVersion: app.getVersion(),
      strategy: "installer",
      stagedPath: staged.path,
    })
    showUpdateNotification(
      nativeT("desktop.updater.notification.installing.title"),
      nativeT("desktop.updater.notification.installing.message", { version }),
    )
    // Detached silent NSIS: the installer survives the app quitting.
    const child = spawn(staged.path, ["/S"], { detached: true, stdio: "ignore" })
    child.unref()
    setAppQuitting()
    app.quit()
    return
  }

  if (process.platform === "darwin") {
    await appendApplyLog(userDataPath, { event: "manual.opened", to: staged.version, platform: "darwin" })
    await shell.openPath(staged.path)
    showUpdateNotification(
      nativeT("desktop.updater.notification.manualMac.title"),
      nativeT("desktop.updater.notification.manualMac.message"),
    )
    return
  }

  const appImage = process.env.APPIMAGE
  if (appImage) {
    const backupPath = `${appImage}.backup-${app.getVersion()}`
    await beginUpdateApply({
      userDataPath,
      targetVersion: staged.version,
      previousVersion: app.getVersion(),
      strategy: "swap",
      stagedPath: staged.path,
      targetPath: appImage,
      backupPath,
    })
    await swapStagedFile({ stagedPath: staged.path, targetPath: appImage, backupPath })
    await chmod(appImage, 0o755)
    await appendApplyLog(userDataPath, { event: "apply.swapped", to: staged.version, targetPath: appImage })
    showUpdateNotification(
      nativeT("desktop.updater.notification.installing.title"),
      nativeT("desktop.updater.notification.installing.message", { version }),
    )
    setAppQuitting()
    app.relaunch()
    app.quit()
    return
  }

  await appendApplyLog(userDataPath, { event: "manual.opened", to: staged.version, platform: "linux" })
  await chmod(staged.path, 0o755)
  shell.openPath(dirname(staged.path))
  showUpdateNotification(
    nativeT("desktop.updater.notification.manualLinux.title"),
    nativeT("desktop.updater.notification.manualLinux.message"),
  )
}

function attachUpdateNotifications(
  controller: UpdaterController,
  runInstall: (version: string) => Promise<void>,
  logger: ReturnType<typeof getLogger>,
) {
  const store = getStore("coderrupee.updater")
  const currentVersion = app.getVersion()
  const downloadingShown = new Set<string>()
  let flow: Promise<unknown> | undefined

  const lastNotifiedVersion = () => {
    const value = store.get(notifiedKey)
    return typeof value === "string" ? value : undefined
  }

  // One install flow at a time; a failed run clears the guard so the click can retry.
  const startInstall = (version: string) => {
    if (flow) return
    flow = runInstall(version)
      .catch((error) => {
        const message = error instanceof Error ? error.message : String(error)
        logger.log("update install flow failed", { message })
        void applyTaskbarProgress(-1)
        showUpdateNotification(
          nativeT("desktop.updater.notification.failed.title"),
          nativeT("desktop.updater.notification.failed.message"),
        )
      })
      .finally(() => {
        flow = undefined
      })
  }

  controller.subscribe((state) => {
    if (state.status !== "downloading") void applyTaskbarProgress(-1)
    if (state.status === "downloading") {
      if (
        UNSIGNED_BUILD ||
        !isNewerVersion(state.version, currentVersion) ||
        state.version === lastNotifiedVersion() ||
        downloadingShown.has(state.version)
      ) {
        return
      }
      downloadingShown.add(state.version)
      showUpdateNotification(
        nativeT("desktop.updater.notification.downloading.title"),
        nativeT("desktop.updater.notification.downloading.message", { version: state.version }),
      )
      return
    }
    if (state.status !== "ready") return
    if (!isNewerVersion(state.version, currentVersion) || state.version === lastNotifiedVersion()) return
    store.set(notifiedKey, state.version)
    showUpdateNotification(
      nativeT("desktop.updater.notification.available.title"),
      nativeT("desktop.updater.notification.available.message", { version: state.version }),
      () => startInstall(state.version),
    )
  })
}

export function setAutoUpdaterInstallOnQuit(enabled: boolean) {
  if (UNSIGNED_BUILD) return
  autoUpdater.autoInstallOnAppQuit = enabled
}

let unsignedQuitInstallStarted = false

// Unsigned artifacts cannot use electron-updater's autoInstallOnAppQuit, so
// the quit path stages and hands the release asset to the OS instead.
export async function installUnsignedUpdateOnQuit() {
  if (!UNSIGNED_BUILD || unsignedQuitInstallStarted) return
  unsignedQuitInstallStarted = true
  await installUnsignedUpdate(getLogger())
}

export function setupAutoUpdater(stop: () => Promise<void>, options?: { installOnQuit?: boolean }) {
  const logger = getLogger()

  if (UNSIGNED_BUILD) {
    const controller = createUpdaterController({
      enabled: UPDATER_ENABLED,
      currentVersion: app.getVersion(),
      backend: {
        checkForUpdates: async () => {
          const version = await fetchLatestVersion(logger, app.getVersion())
          return {
            isUpdateAvailable: Boolean(version),
            updateInfo: version ? { version } : undefined,
          }
        },
        downloadUpdate: async () => {
          // No-op for unsigned builds: background checks must not auto-install.
          // The update notification click flow runs the real installer instead.
        },
        quitAndInstall: () => {
          setAppQuitting()
          app.quit()
        },
      },
      persistence: { get: () => undefined, set: () => {}, clear: () => {} },
      stop,
      log: (message, data) => logger.log(message, data),
    })
    attachUpdateNotifications(controller, () => installUnsignedUpdate(logger), logger)
    return controller
  }

  autoUpdater.logger = logger
  autoUpdater.channel = "latest"
  autoUpdater.allowPrerelease = false
  autoUpdater.allowDowngrade = false
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = options?.installOnQuit === true
  logger.log("auto updater configured", {
    channel: autoUpdater.channel,
    allowPrerelease: autoUpdater.allowPrerelease,
    allowDowngrade: autoUpdater.allowDowngrade,
    currentVersion: app.getVersion(),
  })

  autoUpdater.on("download-progress", (progress) => {
    void applyTaskbarProgress(progress.percent / 100)
  })
  autoUpdater.on("update-downloaded", () => void applyTaskbarProgress(-1))
  autoUpdater.on("error", () => void applyTaskbarProgress(-1))

  const store = getStore("coderrupee.updater")
  const backend: UpdaterBackend = {
    checkForUpdates: () => autoUpdater.checkForUpdates(),
    downloadUpdate: () => autoUpdater.downloadUpdate(),
    quitAndInstall: async () => {
      // quitAndInstall closes all windows before emitting before-quit, so
      // flag the quit first to keep window ids persisted for restore.
      setAppQuitting()
      const userDataPath = app.getPath("userData")
      const ready = store.get(key) as UpdaterReadyRecord | undefined
      if (ready?.version) {
        await beginUpdateApply({
          userDataPath,
          targetVersion: ready.version,
          previousVersion: app.getVersion(),
          strategy: "installer",
        })
      }
      try {
        await autoUpdater.quitAndInstall()
      } catch (error) {
        // The install failed and the app keeps running; clear the flag so
        // deliberate window closes prune ids again.
        await clearUpdateMarker(userDataPath).catch(() => undefined)
        await appendApplyLog(userDataPath, {
          event: "apply.failed",
          error: error instanceof Error ? error.message : String(error),
        }).catch(() => undefined)
        setAppQuitting(false)
        throw error
      }
    },
  }
  const controller = createUpdaterController({
    enabled: UPDATER_ENABLED,
    currentVersion: app.getVersion(),
    backend,
    persistence: {
      get() {
        const value = store.get(key)
        if (!value || typeof value !== "object" || !("version" in value) || typeof value.version !== "string") return
        return { version: value.version } satisfies UpdaterReadyRecord
      },
      set: (value) => store.set(key, value),
      clear: () => store.delete(key),
    },
    stop,
    log: (message, data) => logger.log(message, data),
  })
  attachUpdateNotifications(
    controller,
    async (version) => {
      // The controller already downloaded during its check; this call resolves
      // from the electron-updater cache and surfaces the staged update.
      await backend.downloadUpdate()
      showUpdateNotification(
        nativeT("desktop.updater.notification.ready.title"),
        nativeT("desktop.updater.notification.ready.message", { version }),
        () => {
          controller.install().catch((error) => {
            const message = error instanceof Error ? error.message : String(error)
            logger.log("update install failed", { message })
          })
        },
      )
    },
    logger,
  )
  return controller
}

export async function showUpdaterDialog(controller: ReturnType<typeof setupAutoUpdater>, alertOnFail: boolean) {
  if (UNSIGNED_BUILD) return showManualUpdaterDialog(alertOnFail)

  const state = await controller.check()
  if (state.status === "error") {
    if (!alertOnFail) return
    await dialog.showMessageBox({
      type: "error",
      message: nativeT("desktop.updater.dialog.checkFailed.message"),
      title: nativeT("desktop.updater.dialog.checkFailed.title"),
    })
    return
  }
  if (state.status === "up-to-date") {
    if (!alertOnFail) return
    await dialog.showMessageBox({
      type: "info",
      message: nativeT("desktop.updater.dialog.upToDate.message"),
      title: nativeT("desktop.updater.dialog.upToDate.title"),
    })
    return
  }
  if (state.status !== "ready") return

  const response = await dialog.showMessageBox({
    type: "info",
    message: nativeT("desktop.updater.dialog.ready.message", { version: state.version }),
    title: nativeT("desktop.updater.dialog.ready.title"),
    buttons: [nativeT("desktop.updater.dialog.restart"), nativeT("desktop.updater.dialog.later")],
    defaultId: 0,
    cancelId: 1,
  })
  if (response.response === 0) await controller.install()
}

async function showManualUpdaterDialog(alertOnFail: boolean) {
  const logger = getLogger()
  try {
    const version = await fetchLatestVersion(logger, app.getVersion())
    if (!version) {
      if (!alertOnFail) return
      await dialog.showMessageBox({
        type: "info",
        message: nativeT("desktop.updater.dialog.upToDate.message"),
        title: nativeT("desktop.updater.dialog.upToDate.title"),
      })
      return
    }
    const response = await dialog.showMessageBox({
      type: "info",
      message: nativeT("desktop.updater.dialog.manual.message", { version }),
      title: nativeT("desktop.updater.dialog.manual.title"),
      buttons: [nativeT("desktop.updater.dialog.manual.download"), nativeT("desktop.updater.dialog.later")],
      defaultId: 0,
      cancelId: 1,
    })
    if (response.response === 0) {
      await shell.openExternal(RELEASES_PAGE)
    }
  } catch (error) {
    if (!alertOnFail) return
    logger.log("manual update check failed", { message: error instanceof Error ? error.message : String(error) })
    await dialog.showMessageBox({
      type: "error",
      message: nativeT("desktop.updater.dialog.checkFailed.message"),
      title: nativeT("desktop.updater.dialog.checkFailed.title"),
    })
  }
}
