import type { BrowserWindow } from "electron"

export function clampBadgeCount(value: unknown) {
  const count = typeof value === "number" ? value : Number(value)
  if (!Number.isFinite(count)) return 0
  return Math.max(0, Math.floor(count))
}

export function overlayDescription(count: number) {
  return count > 0 ? String(count) : ""
}

export async function applyBadgeCount(count: number) {
  const safe = clampBadgeCount(count)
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
  if (process.platform === "darwin") {
    app.dock?.bounce("informational")
    return
  }
  win?.flashFrame(true)
}

async function overlayIcon(count: number) {
  if (count <= 0) return null
  const { nativeImage } = await import("electron")
  const { appIconPath } = await import("./windows")
  const image = nativeImage.createFromPath(appIconPath())
  if (image.isEmpty()) return null
  return image.resize({ width: 16, height: 16 })
}
