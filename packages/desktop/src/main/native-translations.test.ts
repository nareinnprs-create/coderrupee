import { describe, expect, test } from "bun:test"
import {
  createDesktopNativeBundle,
  DESKTOP_NATIVE_ENGLISH,
} from "@coderrupee/app/i18n/desktop-native"
import { nativeT, setNativeTranslations } from "./native-translations"

describe("desktop native copy", () => {
  test("brands CLI install and onboarding copy", () => {
    expect(nativeT("desktop.menu.installCli")).toBe("Install CLI...")
    expect(nativeT("desktop.onboarding.defaultProject")).toBe("Default Project")
    const installed = nativeT("desktop.cli.installed.message", { path: "C:/Users/me/bin" })
    expect(installed).toContain("C:/Users/me/bin")
    expect(installed).toContain("coderrupee")
    expect(installed.toLowerCase()).not.toContain("opencode")
  })

  test("accepts a matching bundle and ignores identical updates", () => {
    const bundle = createDesktopNativeBundle("en", (key) => DESKTOP_NATIVE_ENGLISH[key])
    expect(setNativeTranslations(bundle)).toBe(false)
    const translated = createDesktopNativeBundle("de", (key) => `de:${DESKTOP_NATIVE_ENGLISH[key]}`)
    expect(setNativeTranslations(translated)).toBe(true)
    expect(nativeT("desktop.menu.settings")).toBe("de:Settings")
    expect(setNativeTranslations(bundle)).toBe(true)
    expect(nativeT("desktop.menu.settings")).toBe("Settings")
  })
})
