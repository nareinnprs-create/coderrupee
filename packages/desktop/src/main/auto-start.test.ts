import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import { buildLinuxDesktopEntry, linuxAutostartPath } from "./auto-start"

describe("auto-start", () => {
  test("builds a Linux autostart desktop entry", () => {
    expect(buildLinuxDesktopEntry("/opt/coderrupee/coderrupee")).toBe(
      [
        "[Desktop Entry]",
        "Type=Application",
        "Name=CoderRupee",
        "Exec=/opt/coderrupee/coderrupee",
        "X-GNOME-Autostart-enabled=true",
        "",
      ].join("\n"),
    )
  })

  test("quotes Exec paths with spaces or quotes", () => {
    expect(buildLinuxDesktopEntry("/home/me/My Apps/coderrupee")).toContain(
      'Exec="/home/me/My Apps/coderrupee"',
    )
    expect(buildLinuxDesktopEntry('/tmp/a"b')).toContain('Exec="/tmp/a\\"b"')
  })

  test("resolves the Linux autostart path under the home directory", () => {
    expect(linuxAutostartPath("/home/me")).toBe(join("/home/me", ".config", "autostart", "coderrupee.desktop"))
  })
})
