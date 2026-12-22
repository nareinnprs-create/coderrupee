import {
  DESKTOP_MENU,
  desktopMenuVisible,
  type DesktopMenuAction,
  type DesktopMenuPlatform,
  type DesktopMenuRole,
} from "@coderrupee/app/desktop-menu"
import type { DesktopNativeKey } from "@coderrupee/app/i18n/desktop-native"

export type MenuEntryTemplate =
  | { type: "separator" }
  | {
      type: "item"
      label?: string
      role?: DesktopMenuRole
      command?: string
      action?: DesktopMenuAction
      href?: string
      accelerator?: string
      enabled?: boolean
    }

export type MenuTemplate = {
  label: string
  role?: DesktopMenuRole
  submenu?: MenuEntryTemplate[]
}

export function buildMenuTemplate(input: {
  platform: DesktopMenuPlatform
  translate: (key: DesktopNativeKey) => string
  updaterEnabled: boolean
}): MenuTemplate[] {
  return DESKTOP_MENU.filter((menu) => desktopMenuVisible(menu, input.platform)).map((menu) => ({
    label: input.translate(menu.labelKey),
    role: menu.role,
    submenu: menu.items
      ?.filter((entry) => desktopMenuVisible(entry, input.platform))
      .map((entry): MenuEntryTemplate => {
        if (entry.type === "separator") return { type: "separator" }
        return {
          type: "item",
          label: entry.labelKey ? input.translate(entry.labelKey) : undefined,
          role: entry.role,
          command: entry.command,
          action: entry.action,
          href: entry.href,
          accelerator: entry.accelerator?.[input.platform],
          enabled: entry.enabled === "updater" ? input.updaterEnabled : undefined,
        }
      }),
  }))
}

export function menuActionIds(platform: DesktopMenuPlatform): DesktopMenuAction[] {
  const ids = new Set<DesktopMenuAction>()
  for (const menu of DESKTOP_MENU.filter((item) => desktopMenuVisible(item, platform))) {
    for (const entry of menu.items ?? []) {
      if (entry.type === "separator" || !desktopMenuVisible(entry, platform)) continue
      if (entry.action) ids.add(entry.action)
    }
  }
  return [...ids]
}

export function menuItemByKey(platform: DesktopMenuPlatform, key: string) {
  for (const menu of buildMenuTemplate({ platform, translate: (value) => value, updaterEnabled: true })) {
    for (const entry of menu.submenu ?? []) {
      if (entry.type === "separator") continue
      if (entry.command === key || entry.action === key || entry.role === key) return entry
    }
  }
  return undefined
}
