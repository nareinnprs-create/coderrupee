import { beforeEach, describe, expect, test } from "bun:test"

const src = await Bun.file(new URL("../public/coderrupee-theme-preload.js", import.meta.url)).text()

const run = () => Function(src)()

const setSystemDark = (matches: boolean) =>
  Object.defineProperty(window, "matchMedia", {
    value: () => ({ matches }) as MediaQueryList,
    configurable: true,
  })

beforeEach(() => {
  document.head.innerHTML = ""
  document.documentElement.removeAttribute("data-theme")
  document.documentElement.removeAttribute("data-color-scheme")
  document.documentElement.style.removeProperty("background-color")
  localStorage.clear()
  setSystemDark(false)
})

describe("theme preload", () => {
  test.each([
    { stored: undefined, systemDark: false, scheme: "light", background: "#F6F7F9" },
    { stored: "dark", systemDark: false, scheme: "dark", background: "#171A2E" },
    { stored: "light", systemDark: true, scheme: "light", background: "#F6F7F9" },
    { stored: "system", systemDark: true, scheme: "dark", background: "#171A2E" },
  ])(
    "paints the default theme in $scheme for stored scheme $stored (system dark: $systemDark)",
    ({ stored, systemDark, scheme, background }) => {
      setSystemDark(systemDark)

      if (stored) localStorage.setItem("opencode-color-scheme", stored)
      run()

      expect(document.documentElement.dataset.theme).toBe("coderrupee")
      expect(document.documentElement.dataset.colorScheme).toBe(scheme)
      expect(document.documentElement.style.backgroundColor).toBe(background)
    },
  )

  test("migrates fork-era coderrupee-* keys into the opencode-* keys and drops the legacy ones", () => {
    localStorage.setItem("coderrupee-theme-id", "nightowl")
    localStorage.setItem("coderrupee-color-scheme", "dark")
    localStorage.setItem("coderrupee-theme-css-light", "--background-base:#fff;")
    localStorage.setItem("coderrupee-theme-css-dark", "--background-base:#010203;")
    setSystemDark(true)

    run()

    expect(localStorage.getItem("opencode-theme-id")).toBe("nightowl")
    expect(localStorage.getItem("opencode-color-scheme")).toBe("dark")
    expect(localStorage.getItem("opencode-theme-css-light")).toBe("--background-base:#fff;")
    expect(localStorage.getItem("opencode-theme-css-dark")).toBe("--background-base:#010203;")
    expect(localStorage.getItem("coderrupee-theme-id")).toBe(null)
    expect(localStorage.getItem("coderrupee-color-scheme")).toBe(null)
    expect(localStorage.getItem("coderrupee-theme-css-light")).toBe(null)
    expect(localStorage.getItem("coderrupee-theme-css-dark")).toBe(null)
    expect(document.documentElement.dataset.theme).toBe("nightowl")
  })

  test("a stored choice in the new keys is never overwritten by migration", () => {
    localStorage.setItem("opencode-theme-id", "nord")
    localStorage.setItem("coderrupee-theme-id", "dracula")

    run()

    expect(localStorage.getItem("opencode-theme-id")).toBe("nord")
  })

  test("the retired oc-1 fork id remaps to the default theme", () => {
    localStorage.setItem("coderrupee-theme-id", "oc-1")

    run()

    expect(localStorage.getItem("opencode-theme-id")).toBe("coderrupee")
    expect(document.documentElement.dataset.theme).toBe("coderrupee")
  })

  test("restores the cached css of a selected non-default theme", () => {
    localStorage.setItem("opencode-theme-id", "nightowl")
    localStorage.setItem("opencode-color-scheme", "dark")
    localStorage.setItem("opencode-theme-css-dark", "--background-base:#010203;")

    run()

    expect(document.documentElement.dataset.theme).toBe("nightowl")
    expect(document.documentElement.dataset.colorScheme).toBe("dark")
    expect(document.getElementById("oc-theme-preload")?.textContent).toContain("--background-base:#010203;")
  })
})
