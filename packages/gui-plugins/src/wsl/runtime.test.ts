import { expect, test } from "bun:test"
import { createWslRuntime, wslArgs, wslCliInstallCommand } from "./runtime"

test("wslArgs bypasses the distro default shell", () => {
  expect(wslArgs(["sh", "-lc", 'printf "%s\\n" "$HOME"'], "Debian")).toEqual([
    "-d",
    "Debian",
    "--exec",
    "sh",
    "-lc",
    'printf "%s\\n" "$HOME"',
  ])
  expect(wslArgs(["bash", "-se"], "Debian", "root")).toEqual([
    "-d",
    "Debian",
    "--user",
    "root",
    "--exec",
    "bash",
    "-se",
  ])
})

test("wsl cli install command uses the CoderRupee installer and local binary path", () => {
  const command = wslCliInstallCommand({ version: "2.0.0", binary: "C:\\Program Files\\coderrupee" })

  expect(command).toContain("https://coderrupee.opraiz.com/install")
  expect(command).toContain(`--binary "$(wslpath -a 'C:\\Program Files\\coderrupee')"`)
  expect(command).toContain('"$HOME/.coderrupee/bin/coderrupee" --version')
})

// Exercise the real wsl.exe argv path: with `--`, WSL routes the command line through the distro's
// default shell, which expands `$cli` to "" before `sh` runs the script (#48640).
const runtime = createWslRuntime((key) => key)

const distro =
  process.platform === "win32" && (await runtime.probeRuntime()).available
    ? (await runtime.listInstalled().catch(() => [])).find((item) => item.isDefault)?.name
    : undefined

// A cold WSL VM takes several seconds to answer.
test.skipIf(!distro)(
  "inline scripts keep their own variable expansion inside WSL",
  async () => {
    const result = await runtime.runWslSh(['cli="from-script"', 'printf "%s\\n" "$cli"'].join("\n"), distro, {
      timeoutMs: 60_000,
    })
    expect(result.code).toBe(0)
    expect(result.stdout.trim()).toBe("from-script")
  },
  90_000,
)
