import { BrowserWindow, Menu } from "electron"
import type { MenuItemConstructorOptions } from "electron"

import { UPDATER_ENABLED } from "./constants"
import { runDesktopMenuAction, type DesktopMenuActionHandlers } from "./desktop-menu-actions"
import { buildMenuTemplate, type MenuEntryTemplate } from "./menu-template"
import { openExternalURL } from "./windows"
import { nativeT } from "./native-translations"

type Deps = {
  trigger: (id: string) => void
  checkForUpdates: () => void
  installCli?: DesktopMenuActionHandlers["installCli"]
  relaunch: () => void
}

export function createMenu(deps: Deps) {
  if (process.platform !== "darwin") return

  const handlers: DesktopMenuActionHandlers = {
    checkForUpdates: deps.checkForUpdates,
    installCli: deps.installCli,
    relaunch: deps.relaunch,
  }
  const template = buildMenuTemplate({
    platform: "macos",
    translate: (key) => nativeT(key),
    updaterEnabled: UPDATER_ENABLED,
  }).map((menu): MenuItemConstructorOptions => {
    if (menu.role) return { role: nativeRole(menu.role), label: menu.label }
    return {
      label: menu.label,
      submenu: menu.submenu?.map((entry) => nativeItem(entry, deps, handlers)),
    }
  })

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

function nativeItem(
  entry: MenuEntryTemplate,
  deps: Deps,
  handlers: DesktopMenuActionHandlers,
): MenuItemConstructorOptions {
  if (entry.type === "separator") return { type: "separator" }

  const item: MenuItemConstructorOptions = {
    label: entry.label,
    accelerator: entry.accelerator,
    enabled: entry.enabled,
  }
  if (entry.role) return { ...item, role: nativeRole(entry.role) }

  if (entry.command) {
    const command = entry.command
    item.click = () => deps.trigger(command)
  }
  if (entry.action) {
    const action = entry.action
    item.click = () => runDesktopMenuAction(BrowserWindow.getFocusedWindow(), action, handlers)
  }
  if (entry.href) {
    const href = entry.href
    item.click = () => openExternalURL(href)
  }

  return item
}

function nativeRole(role: string) {
  return role as NonNullable<MenuItemConstructorOptions["role"]>
}
