import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join } from "node:path"
import { AUTO_START_KEY } from "./store-keys"

export const LINUX_AUTOSTART_FILE = "coderrupee.desktop"

export function linuxAutostartPath(home = homedir()) {
  return join(home, ".config", "autostart", LINUX_AUTOSTART_FILE)
}

export function buildLinuxDesktopEntry(execPath: string) {
  const exec = /[\s"]/.test(execPath) ? `"${execPath.replace(/"/g, '\\"')}"` : execPath
  return [
    "[Desktop Entry]",
    "Type=Application",
    "Name=CoderRupee",
    `Exec=${exec}`,
    "X-GNOME-Autostart-enabled=true",
    "",
  ].join("\n")
}

export async function getAutoStartEnabled() {
  if (process.platform === "linux") return existsSync(linuxAutostartPath())
  const { app } = await import("electron")
  return app.getLoginItemSettings().openAtLogin
}

export async function setAutoStartEnabled(enabled: boolean) {
  if (process.platform === "linux") {
    const path = linuxAutostartPath()
    if (enabled) {
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, buildLinuxDesktopEntry(process.env.APPIMAGE || process.execPath))
    } else rmSync(path, { force: true })
  } else {
    const { app } = await import("electron")
    app.setLoginItemSettings({ openAtLogin: enabled })
  }
  const { getStore } = await import("./store")
  getStore().set(AUTO_START_KEY, enabled)
}
