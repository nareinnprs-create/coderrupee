import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { Crash } from "@coderrupee/core/crash"

/**
 * Writes a local report for every crash and uploads it only when the user opted in.
 * An uncaught exception still exits the process, after the upload has had a bounded chance.
 */
export function installCrashHandlers(input: {
  dir: string
  version: string
  enabled: () => boolean
  write?: (message: string, extra?: unknown) => void
}) {
  const capture = async (kind: string, error: unknown) => {
    const report = Crash.describe(kind, error, input.version)
    const text = Crash.redact(JSON.stringify(report))
    const file = join(input.dir, `crash-${Date.now()}.json`)

    mkdirSync(input.dir, { recursive: true })
    writeFileSync(file, text)
    input.write?.(`${kind} report written`, { file })

    if (!input.enabled()) return
    await Crash.upload(report).catch((uploadError) => input.write?.("crash upload failed", { error: uploadError }))
  }

  process.on("uncaughtException", (error) => {
    void capture("uncaughtException", error).finally(() => process.exit(1))
  })
  process.on("unhandledRejection", (reason) => {
    void capture("unhandledRejection", reason)
  })
}
