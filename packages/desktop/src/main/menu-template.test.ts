import { describe, expect, test } from "bun:test"
import { buildMenuTemplate, menuActionIds, menuItemByKey } from "./menu-template"

describe("desktop menu template", () => {
  test("renders branded labels and the macOS app menu with updater and CLI install", () => {
    const template = buildMenuTemplate({ platform: "macos", translate: (key) => key, updaterEnabled: true })
    const labels = template.map((menu) => menu.label)
    expect(labels).toEqual([
      "desktop.menu.app",
      "desktop.menu.file",
      "desktop.menu.edit",
      "desktop.menu.view",
      "desktop.menu.go",
      "desktop.menu.window",
      "desktop.menu.help",
    ])
    const appMenu = template[0]
    expect(appMenu.submenu).toContainEqual(
      expect.objectContaining({
        label: "desktop.menu.installCli",
        action: "app.installCli",
      }),
    )
    expect(appMenu.submenu).toContainEqual(
      expect.objectContaining({ label: "desktop.menu.checkForUpdates", action: "app.checkForUpdates", enabled: true }),
    )
  })

  test("exposes OpenCode-parity accelerators for sessions, projects, windows, sidebar, and zoom", () => {
    expect(menuItemByKey("macos", "tab.new")).toMatchObject({ accelerator: "Cmd+N" })
    expect(menuItemByKey("macos", "project.select")).toMatchObject({ accelerator: "Cmd+O" })
    expect(menuItemByKey("windows", "project.select")).toMatchObject({ accelerator: "Ctrl+O" })
    expect(menuItemByKey("macos", "window.new")).toMatchObject({ accelerator: "Cmd+Shift+N" })
    expect(menuItemByKey("windows", "window.new")).toMatchObject({ accelerator: "Ctrl+Shift+N" })
    expect(menuItemByKey("macos", "close")).toMatchObject({ accelerator: "Shift+Cmd+W" })
    expect(menuItemByKey("windows", "close")).toMatchObject({ accelerator: "Ctrl+Shift+W" })
    expect(menuItemByKey("macos", "sidebar.toggle")).toMatchObject({ accelerator: "Shift+Cmd+B" })
    expect(menuItemByKey("macos", "view.resetZoom")).toMatchObject({ accelerator: "Cmd+0" })
    expect(menuItemByKey("macos", "view.zoomIn")).toMatchObject({ accelerator: "Cmd+=" })
    expect(menuItemByKey("macos", "view.zoomOut")).toMatchObject({ accelerator: "Cmd+-" })
    expect(menuItemByKey("windows", "view.zoomIn")).toMatchObject({ accelerator: "Ctrl++" })
    expect(menuItemByKey("windows", "settings.open")).toMatchObject({ accelerator: "Ctrl+," })
  })

  test("offers CLI install from the Windows help menu where the app menu is not shown", () => {
    expect(menuItemByKey("windows", "app.installCli")).toMatchObject({ label: "desktop.menu.installCli" })
    const windowsMenus = buildMenuTemplate({ platform: "windows", translate: (key) => key, updaterEnabled: false })
    expect(windowsMenus.some((menu) => menu.label === "desktop.menu.app")).toBe(false)
  })

  test("covers every non-hosted desktop action on both platforms", () => {
    const expected = [
      "app.checkForUpdates",
      "app.installCli",
      "app.relaunch",
      "edit.copy",
      "edit.cut",
      "edit.delete",
      "edit.paste",
      "edit.redo",
      "edit.selectAll",
      "edit.undo",
      "view.reload",
      "view.resetZoom",
      "view.toggleDevTools",
      "view.toggleFullscreen",
      "view.zoomIn",
      "view.zoomOut",
      "window.close",
      "window.minimize",
      "window.new",
      "window.toggleMaximize",
    ]
    expect(menuActionIds("macos").sort()).toEqual(expected)
    // Check for Updates lives in the macOS app menu; Windows exposes it from the tray.
    expect(menuActionIds("windows").sort()).toEqual(expected.filter((id) => id !== "app.checkForUpdates"))
  })
})
