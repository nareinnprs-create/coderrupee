import { expect, test } from "bun:test"
import { discoverScript, installScript, parseVersion, quote, versionScript } from "./remote-cli"

test("discovers CoderRupee CLI with a legacy OpenCode fallback", () => {
  const script = discoverScript()

  expect(script).toContain("command -v coderrupee")
  expect(script).toContain('"$HOME/.coderrupee/bin/coderrupee"')
  expect(script).toContain('"$HOME/.opencode/bin/opencode"')
})

test("installs CoderRupee from the hosted installer and verifies the installed path", () => {
  const script = installScript({ version: "2.0.0-beta.1" })

  expect(script).toContain("https://coderrupee.opraiz.com/install")
  expect(script).toContain("--version '2.0.0-beta.1'")
  expect(script).toContain('"$HOME/.coderrupee/bin/coderrupee" --version')
  expect(script).not.toContain(".opencode")
  expect(() => installScript({ version: '2.0.0"; whoami' })).toThrow()
})

test("passes a local binary path through to the installer", () => {
  const script = installScript({ version: "local", binary: `"$(wslpath -a ${quote("C:\\Users\\dev\\coderrupee")})"` })

  expect(script).toContain("--binary")
  expect(script).toContain("wslpath -a 'C:\\Users\\dev\\coderrupee'")
  expect(script).not.toContain("--version 'local'")
})

test("quotes shell arguments and parses CLI versions", () => {
  expect(quote("a'b")).toBe("'a'\\''b'")
  expect(parseVersion("2.0.0\n")).toBe("2.0.0")
  expect(parseVersion("coderrupee v2.0.0\n")).toBe("2.0.0")
  expect(parseVersion("")).toBeNull()
  expect(versionScript(`"$HOME/.coderrupee/bin/coderrupee"`)).toContain("--version")
})
