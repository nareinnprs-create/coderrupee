import { execFile } from "node:child_process"
import { copyFile, readFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { promisify } from "node:util"

const execFileAsync = promisify(execFile)

/** Development only: builds the Linux CLI from this checkout so WSL runs the same source. */
export async function buildLocalWslCli(input: { version: string; script: string; output: string }) {
  const root = join(dirname(input.script), "../../..")

  const build = async () => {
    // SAFETY: the repository root package.json always pins packageManager.
    const packageManager = (
      JSON.parse(await readFile(join(root, "package.json"), "utf8")) as { packageManager: string }
    ).packageManager

    const target = `linux-${process.arch}`
    await execFileAsync("bunx", [packageManager, "install", "--os=*", "--cpu=*", "--frozen-lockfile"], {
      cwd: root,
      env: process.env,
      windowsHide: true,
    })
    await execFileAsync("bunx", [packageManager, input.script, "--skip-install", "--skip-embed-web-ui"], {
      cwd: root,
      env: { ...process.env, CODERRUPEE_VERSION: input.version, CODERRUPEE_TARGET: target },
      windowsHide: true,
    })
    await copyFile(join(dirname(input.script), "..", "dist", `coderrupee-${target}`, "bin", "coderrupee"), input.output)

    return input.output
  }

  return build()
}
