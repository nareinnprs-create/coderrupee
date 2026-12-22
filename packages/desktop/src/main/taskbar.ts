import { join } from "node:path"
import type { BrowserWindow, ThumbarButton } from "electron"

export function clampBadgeCount(value: unknown) {
  const count = typeof value === "number" ? value : Number(value)
  if (!Number.isFinite(count)) return 0
  return Math.max(0, Math.floor(count))
}

export function overlayDescription(count: number) {
  return count > 0 ? String(count) : ""
}

export function overlaySpec(count: unknown) {
  const safe = clampBadgeCount(count)
  return { visible: safe > 0, description: overlayDescription(safe) }
}

export function clampProgress(value: unknown) {
  if (value === null || value === undefined || value === "") return -1
  const progress = typeof value === "number" ? value : Number(value)
  if (!Number.isFinite(progress) || progress < 0) return -1
  return Math.min(1, progress)
}

export type TaskbarProgressMode = "none" | "normal" | "indeterminate" | "error" | "paused"

export function taskbarProgressSpec(
  progress: unknown,
  options?: { paused?: boolean; error?: boolean; indeterminate?: boolean },
) {
  const value = clampProgress(progress)
  if (options?.indeterminate) return { value: 2, mode: "indeterminate" as const }
  if (value < 0) return { value: -1, mode: "none" as const }
  if (options?.error) return { value, mode: "error" as const }
  if (options?.paused) return { value, mode: "paused" as const }
  return { value, mode: "normal" as const }
}

export function attentionBehavior(input: {
  platform: NodeJS.Platform
  hasWindow: boolean
  focused: boolean
  destroyed: boolean
}) {
  if (input.platform === "darwin") return "dock-bounce" as const
  if (!input.hasWindow || input.destroyed || input.focused) return "none" as const
  return "flash" as const
}

export type ThumbarAction = "newSession" | "newWindow" | "settings"

export const THUMBAR_BUTTONS: ReadonlyArray<{
  id: ThumbarAction
  labelKey: "desktop.menu.newSession" | "desktop.menu.newWindow" | "desktop.menu.settings"
  iconFile: string
}> = [
  { id: "newSession", labelKey: "desktop.menu.newSession", iconFile: "thumbar-new-session.png" },
  { id: "newWindow", labelKey: "desktop.menu.newWindow", iconFile: "thumbar-new-window.png" },
  { id: "settings", labelKey: "desktop.menu.settings", iconFile: "thumbar-settings.png" },
]

export function thumbarButtonSpecs(labels: Record<ThumbarAction, string>) {
  return THUMBAR_BUTTONS.map((button) => ({ id: button.id, label: labels[button.id], iconFile: button.iconFile }))
}

let lastBadgeCount = 0

export async function applyBadgeCount(count: number) {
  const safe = clampBadgeCount(count)
  lastBadgeCount = safe
  const { app, BrowserWindow } = await import("electron")
  if (process.platform === "win32") {
    const image = await overlayIcon(safe)
    for (const win of BrowserWindow.getAllWindows()) {
      if (!win.isDestroyed()) win.setOverlayIcon(image, overlayDescription(safe))
    }
    return
  }
  app.setBadgeCount(safe)
}

export async function syncTaskbarWindow(win: BrowserWindow) {
  if (win.isDestroyed()) return
  if (process.platform === "win32") {
    win.setOverlayIcon(await overlayIcon(lastBadgeCount), overlayDescription(lastBadgeCount))
  }
}

export async function applyTaskbarProgress(
  progress: unknown,
  options?: { paused?: boolean; error?: boolean; indeterminate?: boolean },
) {
  const spec = taskbarProgressSpec(progress, options)
  const { BrowserWindow } = await import("electron")
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.setProgressBar(spec.value, { mode: spec.mode })
  }
}

export async function applyThumbarButtons(
  win: BrowserWindow,
  actions: Partial<Record<ThumbarAction, () => void>>,
) {
  if (process.platform !== "win32" || win.isDestroyed()) return
  const { nativeImage } = await import("electron")
  const { nativeT } = await import("./native-translations")
  const { iconsDirectory } = await import("./windows")
  const labels = Object.fromEntries(THUMBAR_BUTTONS.map((button) => [button.id, nativeT(button.labelKey)])) as Record<
    ThumbarAction,
    string
  >
  const buttons: ThumbarButton[] = []
  for (const spec of thumbarButtonSpecs(labels)) {
    const click = actions[spec.id]
    if (!click) continue
    const icon = nativeImage.createFromPath(join(iconsDirectory(), spec.iconFile))
    buttons.push({
      tooltip: spec.label,
      icon: icon.isEmpty() ? await createSmallAppIcon() : icon,
      click,
    })
  }
  win.setThumbarButtons(buttons)
}

const TRANSPARENT_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="

export function validDragPath(value: unknown) {
  if (typeof value !== "string") return
  const path = value.trim()
  return path ? path : undefined
}

export async function createSmallAppIcon() {
  const { nativeImage } = await import("electron")
  const { appIconPath } = await import("./windows")
  const image = nativeImage.createFromPath(appIconPath())
  if (image.isEmpty()) return nativeImage.createFromDataURL(TRANSPARENT_PNG)
  return image.resize({ width: 16, height: 16 })
}

export async function requestAttention(win: BrowserWindow | null) {
  const { app } = await import("electron")
  const behavior = attentionBehavior({
    platform: process.platform,
    hasWindow: Boolean(win),
    focused: win?.isFocused() === true,
    destroyed: win?.isDestroyed() === true,
  })
  if (behavior === "dock-bounce") {
    app.dock?.bounce("informational")
    return
  }
  if (behavior === "flash") win?.flashFrame(true)
}

async function overlayIcon(count: number) {
  const spec = overlaySpec(count)
  if (!spec.visible) return null
  const { nativeImage } = await import("electron")
  const { appIconPath } = await import("./windows")
  const image = nativeImage.createFromPath(appIconPath())
  if (image.isEmpty()) return null
  return image.resize({ width: 16, height: 16 })
}
