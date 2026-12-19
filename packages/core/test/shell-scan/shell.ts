import fs from "node:fs"
import { Shell } from "@coderrupee/core/shell"

// C:\Windows\System32\bash.exe is the WSL launcher: it routes the command line through the distro
// shell, expanding $VAR and $(...) before bash sees them. Prefer a native POSIX bash on Windows.
export function whichShell(shell: string) {
  const found = Bun.which(shell)
  if (process.platform !== "win32" || shell !== "bash") return found
  if (found && !/^[a-z]:\\windows\\system32\\bash\.exe$/i.test(found)) return found
  const gitbash = Shell.gitbash()
  if (gitbash) return gitbash
  return (
    ["C:\\Program Files\\Git\\usr\\bin\\bash.exe", "C:\\msys64\\usr\\bin\\bash.exe", "C:\\cygwin64\\bin\\bash.exe"].find(
      (candidate) => fs.existsSync(candidate),
    ) ?? null
  )
}
