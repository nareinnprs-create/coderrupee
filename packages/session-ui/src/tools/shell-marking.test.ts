import { GlobalRegistrator } from "@happy-dom/global-registrator"
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import {
  markShellCodeElement,
  markShellText,
  normalizeShellMarking,
  parsePersistedShellMarking,
  readPersistedShellMarking,
  readTerminalShellMarking,
  refreshShellMarking,
  renderShellMarking,
  shellMarkingForLanguage,
  shellMarkingFromSettings,
  shellMarkingSetting,
  shellSegmentMarkers,
} from "./shell-marking"

beforeAll(() => GlobalRegistrator.register())

afterAll(() => {
  localStorage.removeItem("settings.v3")
  refreshShellMarking()
  void GlobalRegistrator.unregister()
})

const visible = (text: string, marking: "bash" | "cmd" | "powershell") =>
  markShellText(text, marking).segments.filter((segment) => segment.kind !== "whitespace")

describe("shell marking settings", () => {
  test("normalizes canonical values, aliases and absent settings to Bash", () => {
    expect(normalizeShellMarking("Bash")).toBe("bash")
    expect(normalizeShellMarking("cmd")).toBe("cmd")
    expect(normalizeShellMarking("bat")).toBe("cmd")
    expect(normalizeShellMarking("PowerShell")).toBe("powershell")
    expect(normalizeShellMarking("pwsh")).toBe("powershell")
    expect(normalizeShellMarking("fish")).toBe("bash")
    expect(normalizeShellMarking(undefined)).toBe("bash")
  })

  test("reads persisted and runtime settings shapes tolerantly", () => {
    expect(shellMarkingFromSettings({ general: { shellMarking: "powershell" } })).toBe("powershell")
    expect(shellMarkingFromSettings({ general: { shellMarkingLanguage: "Cmd" } })).toBe("cmd")
    expect(shellMarkingFromSettings({ shellMarking: "cmd" })).toBe("cmd")
    expect(shellMarkingFromSettings({ terminal: { shellMarkingLanguage: "powershell" } })).toBe("powershell")
    expect(shellMarkingFromSettings(undefined)).toBe("bash")
    expect(parsePersistedShellMarking("not json")).toBe("bash")
    expect(parsePersistedShellMarking(null)).toBe("bash")
    expect(parsePersistedShellMarking(JSON.stringify({ general: { shellMarking: "cmd" } }))).toBe("cmd")
  })

  test("refreshes the reactive setting from storage", () => {
    localStorage.setItem("settings.v3", JSON.stringify({ general: { shellMarking: "powershell" } }))
    expect(readPersistedShellMarking()).toBe("powershell")
    expect(refreshShellMarking()).toBe("powershell")
    expect(shellMarkingSetting()).toBe("powershell")

    localStorage.removeItem("settings.v3")
    expect(refreshShellMarking()).toBe("bash")
    expect(shellMarkingSetting()).toBe("bash")
  })

  test("reads terminal settings through an explicit reader", async () => {
    expect(await readTerminalShellMarking(() => JSON.stringify({ general: { shellMarking: "cmd" } }))).toBe("cmd")
    expect(await readTerminalShellMarking(() => null)).toBe("bash")
  })

  test("maps fence languages to explicit syntaxes or the configured fallback", () => {
    expect(shellMarkingForLanguage("bash", "powershell")).toBe("powershell")
    expect(shellMarkingForLanguage("sh", "cmd")).toBe("cmd")
    expect(shellMarkingForLanguage("cmd", "bash")).toBe("cmd")
    expect(shellMarkingForLanguage("bat", "bash")).toBe("cmd")
    expect(shellMarkingForLanguage("powershell", "bash")).toBe("powershell")
    expect(shellMarkingForLanguage("pwsh", "bash")).toBe("powershell")
    expect(shellMarkingForLanguage("console", "powershell")).toBe("powershell")
  })
})

describe("shell marking modes", () => {
  test("marks Bash commands, flags, strings, operators, paths and comments", () => {
    const result = markShellText('echo "hello $USER" | grep -n "hi" > out.txt # note', "bash")
    const parts = result.segments.filter((segment) => segment.kind !== "whitespace")

    expect(result.marking).toBe("bash")
    expect(parts.map((segment) => [segment.kind, segment.text])).toEqual([
      ["command", "echo"],
      ["string", '"hello $USER"'],
      ["operator", "|"],
      ["command", "grep"],
      ["flag", "-n"],
      ["string", '"hi"'],
      ["operator", ">"],
      ["argument", "out.txt"],
      ["comment", "# note"],
    ])
    expect(result.commands).toHaveLength(2)
    expect(result.commands[0]?.text).toContain('echo "hello $USER"')
    expect(result.commands[1]?.text).toContain('grep -n "hi"')
    expect(parts.find((segment) => segment.text === "echo")?.commandStart).toBe(true)
    expect(parts.find((segment) => segment.text === '"hello $USER"')?.commandEnd).toBe(true)
    expect(parts.find((segment) => segment.text === "grep")?.commandStart).toBe(true)
    expect(parts.find((segment) => segment.text === "out.txt")?.commandEnd).toBe(true)
  })

  test("marks Bash folders and cd targets", () => {
    const result = markShellText("cd src/components && ls ./", "bash")
    const parts = visible("cd src/components && ls ./", "bash")

    expect(parts.map((segment) => [segment.kind, segment.text])).toEqual([
      ["command", "cd"],
      ["folder", "src/components"],
      ["operator", "&&"],
      ["command", "ls"],
      ["folder", "./"],
    ])
    const folder = parts.find((segment) => segment.text === "src/components")
    expect(folder?.folder).toBe(true)
    expect(folder && shellSegmentMarkers(folder)).toContain("folder")
    expect(result.commands).toHaveLength(2)
  })

  test("marks Bash prompts, variables and assignments", () => {
    const prompted = markShellText("$ ls -la\n$ pwd", "bash")
    const parts = prompted.segments.filter((segment) => segment.kind !== "whitespace")

    expect(parts.map((segment) => [segment.kind, segment.text])).toEqual([
      ["prompt", "$"],
      ["command", "ls"],
      ["flag", "-la"],
      ["prompt", "$"],
      ["command", "pwd"],
    ])
    expect(prompted.commands).toHaveLength(2)
    expect(parts.find((segment) => segment.text === "pwd")?.commandEnd).toBe(true)

    const assignment = visible("FOO=bar echo $FOO", "bash")
    expect(assignment.map((segment) => [segment.kind, segment.text])).toEqual([
      ["variable", "FOO=bar"],
      ["command", "echo"],
      ["variable", "$FOO"],
    ])
  })

  test("marks Cmd prompts, folders, flags, variables and comments", () => {
    const source = 'C:\\Users\\me> dir /s "C:\\Program Files" & echo %PATH%'
    const result = markShellText(source, "cmd")
    const parts = result.segments.filter((segment) => segment.kind !== "whitespace")

    expect(parts.map((segment) => [segment.kind, segment.text])).toEqual([
      ["prompt", "C:\\Users\\me>"],
      ["command", "dir"],
      ["flag", "/s"],
      ["string", '"C:\\Program Files"'],
      ["operator", "&"],
      ["command", "echo"],
      ["variable", "%PATH%"],
    ])
    const prompt = parts[0]
    expect(prompt?.folder).toBe(true)
    expect(prompt && shellSegmentMarkers(prompt)).toContain("folder")
    expect(result.commands).toHaveLength(2)

    const comments = visible("REM note\n:: comment\ndir", "cmd")
    expect(comments.map((segment) => [segment.kind, segment.text])).toEqual([
      ["comment", "REM note"],
      ["comment", ":: comment"],
      ["command", "dir"],
    ])
  })

  test("marks PowerShell prompts, cmdlets, flags, folders, variables and comments", () => {
    const source = 'PS C:\\repo> Get-ChildItem -Path .\\src | Where-Object { $_.Name -like "*.ts" } # list'
    const result = markShellText(source, "powershell")
    const parts = result.segments.filter((segment) => segment.kind !== "whitespace")

    expect(parts.map((segment) => [segment.kind, segment.text])).toEqual([
      ["prompt", "PS C:\\repo>"],
      ["command", "Get-ChildItem"],
      ["flag", "-Path"],
      ["folder", ".\\src"],
      ["operator", "|"],
      ["command", "Where-Object"],
      ["operator", "{"],
      ["variable", "$_"],
      ["argument", ".Name"],
      ["flag", "-like"],
      ["string", '"*.ts"'],
      ["operator", "}"],
      ["comment", "# list"],
    ])
    expect(parts[0]?.folder).toBe(true)
    expect(result.commands).toHaveLength(2)

    expect(visible("echo $env:PATH", "powershell").map((segment) => [segment.kind, segment.text])).toEqual([
      ["command", "echo"],
      ["variable", "$env:PATH"],
    ])
  })
})

describe("shell marking DOM rendering", () => {
  test("renders styled spans with command and folder markers without HTML injection", () => {
    const host = document.createElement("code")
    const source = 'cd src && echo "<b>hi</b>"'
    const result = renderShellMarking(host, source, "bash")

    expect(result.marking).toBe("bash")
    expect(host.dataset.shellMarking).toBe("bash")
    expect(host.textContent).toBe(source)
    expect(host.querySelector("b")).toBeNull()
    expect(host.querySelector('[data-shell-segment="command"]')?.textContent).toBe("cd")
    expect(host.querySelector('[data-shell-segment="command"]')?.getAttribute("data-shell-marker")).toContain(
      "command-start",
    )
    expect(host.querySelector('[data-shell-segment="folder"]')?.getAttribute("data-shell-marker")).toContain("folder")
    expect(host.querySelector('[data-shell-segment="folder"]')?.getAttribute("data-shell-marker")).toContain(
      "command-end",
    )
  })

  test("marks markdown shell code elements using the fence language or fallback", () => {
    const code = document.createElement("code")
    const marking = markShellCodeElement(code, "Get-ChildItem -Path .\\src", "powershell", "bash")

    expect(marking).toBe("powershell")
    expect(code.dataset.shellMarking).toBe("powershell")
    expect(code.querySelector('[data-shell-segment="command"]')?.textContent).toBe("Get-ChildItem")
    expect(code.querySelector('[data-shell-segment="folder"]')?.textContent).toBe(".\\src")

    const fallbackCode = document.createElement("code")
    expect(markShellCodeElement(fallbackCode, "dir /s", "console", "cmd")).toBe("cmd")
    expect(fallbackCode.dataset.shellMarking).toBe("cmd")
    expect(fallbackCode.querySelector('[data-shell-segment="flag"]')?.textContent).toBe("/s")
  })
})
