import { readFileSync } from "node:fs"
import path from "path"
import { parse } from "jsonc-parser"
import { Crash } from "@coderrupee/core/crash"
import { Global } from "@coderrupee/core/global"
import { InstallationVersion } from "@coderrupee/core/installation/version"

let installed = false
/** Reports each distinct kind+message once per run. */
export function createReporter(input: { enabled: boolean; upload: (report: Crash.Report) => Promise<void> }) {
  const reported = new Set<string>()
  return (kind: string, error: unknown) => {
    if (!input.enabled) return Promise.resolve()
    const report = Crash.describe(kind, error, InstallationVersion)
    const key = `${report.kind}\n${report.message}`
    if (reported.has(key)) return Promise.resolve()
    reported.add(key)
    Crash.record(report)
    return input.upload(report).catch(() => undefined)
  }
}

/**
 * Forwards sidecar and session failures to the control plane when the user opted in
 * (`CODERRUPEE_CRASH_REPORTS=1` or `experimental.crash_reports`). The same error is
 * reported once per run.
 */
export function installCrashReporting(input: { exitOnCrash?: boolean } = {}) {
  if (installed) return () => {}
  installed = true

  const enabled = process.env.CODERRUPEE_CRASH_REPORTS === "1" || configEnabled()
  const forward = createReporter({ enabled, upload: Crash.upload })

  const crash = (kind: string, error: unknown) => {
    void forward(kind, error).finally(() => {
      if (input.exitOnCrash) process.exit(1)
    })
  }

  const onException = (error: unknown) => crash("sidecar.uncaughtException", error)
  const onRejection = (reason: unknown) => crash("sidecar.unhandledRejection", reason)

  process.on("uncaughtException", onException)
  process.on("unhandledRejection", onRejection)

  return () => {
    process.off("uncaughtException", onException)
    process.off("unhandledRejection", onRejection)
  }
}

function configEnabled() {
  return ["coderrupee.jsonc", "coderrupee.json", "config.json"].some((name) => {
    const text = read(path.join(Global.Path.config, name))
    return text !== undefined && crashReportsFlag(parse(text))
  })
}

function read(file: string) {
  try {
    return readFileSync(file, "utf8")
  } catch {
    return undefined
  }
}

function crashReportsFlag(input: unknown) {
  const data = record(input)
  return record(data?.experimental)?.crash_reports === true
}

function record(input: unknown): Record<string, unknown> | undefined {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return undefined
  return input as Record<string, unknown>
}
