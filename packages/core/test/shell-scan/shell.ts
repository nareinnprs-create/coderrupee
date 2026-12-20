import fs from "node:fs"
import path from "node:path"
import { Shell } from "@coderrupee/core/shell"

// C:\Windows\System32\bash.exe is the WSL launcher: it routes the command line through the distro
// shell, expanding $VAR and $(...) before bash sees them. Prefer a native POSIX shell on Windows.
export function whichShell(shell: string) {
  const found = Bun.which(shell)
  if (process.platform !== "win32") return found
  if (found && !(shell === "bash" && /^[a-z]:\\windows\\system32\\bash\.exe$/i.test(found))) return found
  const gitbash = Shell.gitbash()
  const candidates = [
    gitbash ? path.resolve(path.dirname(gitbash), "..", "usr", "bin", `${shell}.exe`) : null,
    gitbash && shell === "bash" ? gitbash : null,
    `C:\\Program Files\\Git\\usr\\bin\\${shell}.exe`,
    `C:\\msys64\\usr\\bin\\${shell}.exe`,
    `C:\\cygwin64\\bin\\${shell}.exe`,
    process.env.USERPROFILE ? path.join(process.env.USERPROFILE, "msys64", "usr", "bin", `${shell}.exe`) : null,
  ].filter((candidate): candidate is string => Boolean(candidate))
  return candidates.find((candidate) => fs.existsSync(candidate)) ?? null
}
