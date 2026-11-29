import type { ConfigV1 } from "@coderrupee/core/v1/config/config"

/**
 * Pure configuration for the verification gate: the commands a project wants run before a change counts as done.
 * Disabled when no command is configured, so an unconfigured repo behaves exactly as before.
 */

export type VerifyAction = "block" | "warn"

export interface VerifyResolved {
  commands: readonly string[]
  timeoutMs: number
  action: VerifyAction
}

const DEFAULT_TIMEOUT_MS = 10 * 60 * 1000

export function resolve(config: ConfigV1.Info["verification"] | undefined): VerifyResolved | undefined {
  const commands = (config?.commands ?? []).map((command) => command.trim()).filter((command) => command.length > 0)
  if (commands.length === 0) return undefined

  const timeout = config?.timeoutMs

  return {
    commands,
    timeoutMs: timeout !== undefined && Number.isFinite(timeout) && timeout > 0 ? timeout : DEFAULT_TIMEOUT_MS,
    action: config?.action === "warn" ? "warn" : "block",
  }
}

export * as SessionVerify from "./verify"

export type GateFailure = {
  command: string
  code: number
  seconds: number
  output: string
}

function shell(command: string) {
  return Bun.env.ComSpec ? [Bun.env.ComSpec, "/d", "/s", "/c", command] : ["/bin/sh", "-c", command]
}

/**
 * Runs the gate and returns the commands that failed, with their output, so a caller can report or feed them back.
 * Every command runs unless `keepGoing` is false, in which case the first failure ends the run.
 */
export async function runGate(input: {
  commands: readonly string[]
  cwd: string
  timeoutMs: number
  keepGoing?: boolean
}): Promise<GateFailure[]> {
  const failures: GateFailure[] = []

  for (const command of input.commands) {
    const started = Date.now()
    const child = Bun.spawn({ cmd: shell(command), cwd: input.cwd, stdout: "pipe", stderr: "pipe", env: Bun.env })
    const timer = setTimeout(() => child.kill(), input.timeoutMs)

    const output = await Promise.all([
      new Response(child.stdout as ReadableStream).text(),
      new Response(child.stderr as ReadableStream).text(),
    ]).then(([out, err]) => [out, err].filter(Boolean).join("\\n"))

    const code = await child.exited
    clearTimeout(timer)

    if (code === 0) continue

    failures.push({ command, code, seconds: (Date.now() - started) / 1000, output: output.trim() })
    if (!input.keepGoing) break
  }

  return failures
}