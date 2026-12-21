import { describe, expect, test } from "bun:test"
import {
  defaultTerminalSettings,
  normalizeTerminalSettings,
  readTerminalSettings,
  settingsFromJson,
  shellMarkingLanguage,
  shellStartupEnv,
  terminalPane,
} from "./settings"

describe("terminal settings", () => {
  test("normalizes terminal fields and falls back per field", () => {
    expect(
      normalizeTerminalSettings({
        general: {
          terminalPlacement: "bottom",
          shellMarking: "powershell",
          optionAsMeta: true,
          terminalLeaderKey: "  ctrl+a  ",
        },
      }),
    ).toEqual({ placement: "bottom", shellMarking: "powershell", optionAsMeta: true, leaderKey: "ctrl+a" })
    expect(normalizeTerminalSettings({ general: { terminalPlacement: "bad", shellMarking: "fish" } })).toEqual(
      defaultTerminalSettings,
    )
    expect(settingsFromJson("not json")).toEqual(defaultTerminalSettings)
    expect(settingsFromJson(null)).toEqual(defaultTerminalSettings)
  })

  test("reads from an injected reader and maps startup helpers", async () => {
    const settings = await readTerminalSettings(() =>
      Promise.resolve(JSON.stringify({ general: { terminalPlacement: "bottom", shellMarking: "cmd" } })),
    )

    expect(settings).toMatchObject({ placement: "bottom", shellMarking: "cmd" })
    expect(terminalPane("bottom")).toBe("bottom")
    expect(terminalPane("side")).toBe("side")
    expect(shellMarkingLanguage("powershell")).toBe("powershell")
    expect(shellStartupEnv("bash")).toEqual({
      CODER_RUPEE_SHELL_MARKING: "bash",
      CODER_RUPEE_SHELL_INTEGRATION: "bash",
    })
  })
})
