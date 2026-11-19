import { describe, expect, test } from "bun:test"
import type { DesktopTheme, HexColor } from "./types"
import { DEFAULT_THEME_ID } from "./machine"
import { contrastRatio } from "./color"
import { resolveThemeV2 } from "./v2/resolve"
import type { ResolvedV2Theme } from "./types"

const theme: DesktopTheme = await Bun.file(new URL("./themes/coderrupee.json", import.meta.url)).json()

function resolveRef(tokens: ResolvedV2Theme, value: string): HexColor {
  if (value.startsWith("var(--")) return resolveRef(tokens, tokens[value.slice(6, -1)]!)

  return value as HexColor
}

describe("default theme", () => {
  test("the bundled default is the CoderRupee brand theme", () => {
    expect(DEFAULT_THEME_ID).toBe("coderrupee")
    expect(theme.id).toBe(DEFAULT_THEME_ID)
    expect(theme.name).toBe("CoderRupee")
  })

  test.each(["light", "dark"] as const)("%s text stays readable on its derived background", (mode) => {
    const tokens = resolveThemeV2(theme)[mode]
    const background = resolveRef(tokens, tokens["v2-background-bg-base"]!)
    const text = resolveRef(tokens, tokens["v2-text-text-base"]!)

    expect(contrastRatio(text, background)).toBeGreaterThanOrEqual(4.5)
  })

  test.each(["light", "dark"] as const)("%s icons increase in contrast from faint to base", (mode) => {
    const tokens = resolveThemeV2(theme)[mode]
    const background = resolveRef(tokens, tokens["v2-background-bg-base"]!)
    const contrast = (role: string) => contrastRatio(resolveRef(tokens, tokens[`v2-icon-icon-${role}`]!), background)

    expect(contrast("faint")).toBeLessThan(contrast("muted"))
    expect(contrast("muted")).toBeLessThan(contrast("base"))
  })

  test("brand muted tones reach the resolved text tokens", () => {
    expect(resolveThemeV2(theme).light["v2-text-text-muted"]).toBe("#62697D")
    expect(resolveThemeV2(theme).dark["v2-text-text-muted"]).toBe("#AEB3C7")
  })
})
