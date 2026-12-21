import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import {
  cliShimDir,
  mergePathEntry,
  mergeShellPath,
  parseRegQueryPath,
  PATH_SHIM_MARKER,
  shellPathExportLine,
  unixShimContent,
  windowsShimContent,
} from "./path-shim"

describe("path shim", () => {
  test("builds platform wrapper contents", () => {
    expect(cliShimDir("C:/Users/me/AppData/Roaming/ai.coderrupee.desktop")).toBe(
      join("C:/Users/me/AppData/Roaming/ai.coderrupee.desktop", "bin"),
    )
    expect(windowsShimContent("C:\\Users\\me\\cli\\coderrupee-cli.exe")).toBe(
      '@echo off\r\n"C:\\Users\\me\\cli\\coderrupee-cli.exe" %*\r\n',
    )
    expect(unixShimContent("/home/me/.config/coderrupee/coderrupee-cli")).toBe(
      '#!/bin/sh\nexec "/home/me/.config/coderrupee/coderrupee-cli" "$@"\n',
    )
  })

  test("merges a PATH entry with Windows delimiter and case-insensitive dedupe", () => {
    expect(mergePathEntry(undefined, "C:\\Tools\\bin")).toBe("C:\\Tools\\bin")
    expect(mergePathEntry("C:\\Windows;C:\\Tools", "C:\\Users\\me\\bin")).toBe(
      "C:\\Windows;C:\\Tools;C:\\Users\\me\\bin",
    )
    expect(mergePathEntry("C:\\Windows;c:\\tools\\BIN", "C:\\Tools\\bin")).toBe("C:\\Windows;c:\\tools\\BIN")
    expect(mergePathEntry("C:\\Windows; C:\\Tools ", "c:\\tools")).toBe("C:\\Windows;C:\\Tools")
  })

  test("respects case-sensitive mode and custom delimiter", () => {
    expect(mergePathEntry("/usr/bin", "/usr/bin", { delimiter: ":", caseInsensitive: false })).toBe("/usr/bin")
    expect(mergePathEntry("/usr/bin", "/USR/BIN", { delimiter: ":", caseInsensitive: false })).toBe(
      "/usr/bin:/USR/BIN",
    )
  })

  test("appends the shell PATH export idempotently with a marker", () => {
    const dir = "/home/me/.config/coderrupee/bin"
    const line = shellPathExportLine(dir)
    expect(line).toBe(`export PATH="${dir}:$PATH" ${PATH_SHIM_MARKER}`)

    const once = mergeShellPath("alias ll='ls -la'", dir)
    expect(once).toBe(`alias ll='ls -la'\n${line}\n`)
    expect(mergeShellPath(once, dir)).toBe(once)
    expect(mergeShellPath("", dir)).toBe(`${line}\n`)

    const moved = mergeShellPath(once, "/opt/coderrupee/bin")
    expect(moved).toBe(`alias ll='ls -la'\n${shellPathExportLine("/opt/coderrupee/bin")}\n`)
  })

  test("parses reg query output for the user Path value", () => {
    const output = [
      "",
      "HKEY_CURRENT_USER\\Environment",
      "    Path    REG_EXPAND_SZ    %USERPROFILE%\\bin;C:\\Tools",
      "",
    ].join("\r\n")
    expect(parseRegQueryPath(output)).toBe("%USERPROFILE%\\bin;C:\\Tools")
    expect(parseRegQueryPath("HKEY_CURRENT_USER\\Environment\r\n    Path    REG_SZ    C:\\Tools\r\n")).toBe(
      "C:\\Tools",
    )
    expect(parseRegQueryPath("ERROR: The system was unable to find the specified registry key or value.")).toBe(
      undefined,
    )
  })
})
