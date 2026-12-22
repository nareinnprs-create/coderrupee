import { BrowserWindow, Notification } from "electron"
import type { DesktopMenuAction } from "@coderrupee/app/desktop-menu"
import { createMainWindow, notificationIconPath, updateTitlebar } from "./windows"
import { installCliShim, type CliShimResult } from "./path-shim"
import { write as writeLog } from "./logging"
import { nativeT } from "./native-translations"

export type DesktopMenuActionHandlers = Partial<{
  checkForUpdates: () => void
  installCli: () => Promise<CliShimResult> | void
  relaunch: () => void
}>

export function runDesktopMenuAction(
  win: BrowserWindow | null,
  action: DesktopMenuAction,
  handlers: DesktopMenuActionHandlers = {},
) {
  switch (action) {
    case "app.checkForUpdates":
      handlers.checkForUpdates?.()
      return
    case "app.installCli":
      void installCli(handlers)
      return
    case "app.relaunch":
      handlers.relaunch?.()
      return
    case "window.new":
      createMainWindow()
      return
    case "window.close":
      win?.close()
      return
    case "window.minimize":
      win?.minimize()
      return
    case "window.toggleMaximize":
      if (win?.isMaximized()) {
        win.unmaximize()
        return
      }
      win?.maximize()
      return
    case "view.reload":
      win?.reload()
      return
    case "view.toggleDevTools":
      win?.webContents.toggleDevTools()
      return
    case "view.resetZoom":
      setZoom(win, 1)
      return
    case "view.zoomIn":
      setZoom(win, (win?.webContents.getZoomFactor() ?? 1) + 0.2)
      return
    case "view.zoomOut":
      setZoom(win, (win?.webContents.getZoomFactor() ?? 1) - 0.2)
      return
    case "view.toggleFullscreen":
      win?.setFullScreen(!win.isFullScreen())
      return
    case "edit.undo":
      win?.webContents.undo()
      return
    case "edit.redo":
      win?.webContents.redo()
      return
    case "edit.cut":
      win?.webContents.cut()
      return
    case "edit.copy":
      win?.webContents.copy()
      return
    case "edit.paste":
      win?.webContents.paste()
      return
    case "edit.delete":
      win?.webContents.delete()
      return
    case "edit.selectAll":
      win?.webContents.selectAll()
      return
    default: {
      const exhaustive: never = action
      return exhaustive
    }
  }
}

async function installCli(handlers: DesktopMenuActionHandlers) {
  const result = handlers.installCli
    ? await handlers.installCli()
    : await installCliShim({
        log: (message, meta) => writeLog("cli-shim", message, meta),
        error: (message, meta) => writeLog("cli-shim", message, meta, "error"),
      }).catch((error) => ({ ok: false as const, error: error instanceof Error ? error.message : String(error) }))
  if (!result || !Notification.isSupported()) return
  const title = result.ok ? nativeT("desktop.cli.installed.title") : nativeT("desktop.cli.failed.title")
  const body = result.ok
    ? nativeT("desktop.cli.installed.message", { path: result.path })
    : nativeT("desktop.cli.failed.message", { error: result.error })
  new Notification({ title, body, icon: notificationIconPath() }).show()
}

function setZoom(win: BrowserWindow | null, value: number) {
  if (!win) return
  win.webContents.setZoomFactor(Math.min(Math.max(value, 0.2), 10))
  updateTitlebar(win)
}
