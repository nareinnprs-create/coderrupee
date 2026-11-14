export * as ScheduleCheck from "./check"

import { ChildProcess } from "effect/unstable/process"
import { Duration, Effect, Option, Result, Schema } from "effect"
import { AppProcess, collectStream } from "@coderrupee/core/process"
import { ShellParse } from "@coderrupee/core/shell/parse"
import { Shell } from "@coderrupee/core/shell"
import { Config } from "@/config/config"
import type { Schedule as ScheduleSchema } from "@coderrupee/schema/schedule"
import type { SessionSchema } from "./schema"

const TIMEOUT_MS = 30_000
const MAX_OUTPUT_BYTES = 65_536

export interface RunContext {
  readonly now: number
  readonly checks: number
}

export type Outcome =
  | { readonly ok: true; readonly wake: boolean; readonly state: Schema.Json; readonly message?: string }
  | { readonly ok: false; readonly error: string; readonly invalid?: boolean }

/** Validates condition syntax synchronously before running anything. */
export function validate(condition: ScheduleSchema.Condition): Result.Result<void, string> {
  switch (condition.type) {
    case "shell": {
      if (condition.run.trim() === "") return Result.fail("A shell check needs a command")
      const predicates = [
        condition.is !== undefined,
        condition.matches !== undefined,
        condition.changes !== undefined,
      ].filter(Boolean).length
      if (predicates > 1) return Result.fail("Choose at most one of is, matches or changes")
      if (condition.matches === undefined) return Result.succeed(undefined)
      return Result.try({
        try: () => {
          new RegExp(condition.matches!)
        },
        catch: (cause) =>
          `Invalid regular expression ${JSON.stringify(condition.matches)}: ${cause instanceof Error ? cause.message : String(cause)}`,
      })
    }
    case "code":
      return Result.fail("Code conditions are not supported yet; use a shell condition")
  }
}

export function describe(condition: ScheduleSchema.Condition): string {
  if (condition.type === "shell") return condition.run
  return "code"
}

/** Runs one check in the session's directory under a 30s wall-clock cap. Shell conditions only. */
export const evaluate: (
  session: SessionSchema.Info,
  check: ScheduleSchema.StoredCheck,
  prevState: Schema.Json,
) => Effect.Effect<Outcome> = Effect.fnUntraced(function* (
  session: SessionSchema.Info,
  check: ScheduleSchema.StoredCheck,
  prevState: Schema.Json,
): Effect.Effect<Outcome> {
  if (check.condition.type !== "shell")
    return { ok: false, error: "Code conditions are not supported yet", invalid: true }
  const condition = check.condition

  const run = Effect.gen(function* () {
    const config = yield* Config.Service
    const cfg = yield* config.get()
    const shell = Shell.acceptable(cfg.shell)
    const cwd = session.directory
    const scanned = yield* ShellParse.scan(condition.run, shell, cwd).pipe(Effect.mapError((error) => error.message))
    void scanned

    const command = Shell.ps(shell)
      ? ChildProcess.make(shell, ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", condition.run], {
          cwd,
          stdin: "ignore",
          forceKillAfter: Duration.seconds(3),
        })
      : ChildProcess.make(condition.run, [], {
          cwd,
          shell,
          stdin: "ignore",
          detached: process.platform !== "win32",
          forceKillAfter: Duration.seconds(3),
        })
    const appProcess = yield* AppProcess.Service
    const handle = yield* appProcess.spawn(command)
    const [stdoutBytes, stderrBytes, exitCode] = yield* Effect.all(
      [collectStream(handle.stdout, MAX_OUTPUT_BYTES), collectStream(handle.stderr, MAX_OUTPUT_BYTES), handle.exitCode],
      { concurrency: "unbounded" },
    )
    const stdout = utf8Decode(stdoutBytes)
    const stderr = utf8Decode(stderrBytes)
    const trimmed = stdout.trim()
    const message = trimmed === "" ? undefined : trimmed
    const hasPredicate = condition.is !== undefined || condition.matches !== undefined || condition.changes === true

    if (!hasPredicate) {
      return {
        ok: true as const,
        wake: exitCode === 0,
        state: null,
        ...(exitCode === 0 && message !== undefined ? { message } : {}),
      }
    }

    if (exitCode !== 0) {
      const detail = stderr.trim() || trimmed
      return { ok: false as const, error: `Command exited with code ${exitCode}${detail ? `: ${detail}` : ""}` }
    }

    if (condition.is !== undefined) {
      const wake = trimmed === condition.is.trim()
      return { ok: true as const, wake, state: null, ...(wake && message !== undefined ? { message } : {}) }
    }

    if (condition.matches !== undefined) {
      const wake = new RegExp(condition.matches).test(stdout)
      return { ok: true as const, wake, state: null, ...(wake && message !== undefined ? { message } : {}) }
    }

    // `changes`: wake when the output differs from the previous run's.
    const prevStdout = typeof prevState === "object" && prevState !== null && "stdout" in prevState
      ? String((prevState as { stdout: unknown }).stdout)
      : null
    const wake = prevStdout !== null && stdout !== prevStdout
    return { ok: true as const, wake, state: { stdout } as Schema.Json, ...(wake && message !== undefined ? { message } : {}) }
  })

  return yield* run.pipe(
    Effect.timeoutOption(Duration.seconds(30)),
    Effect.map((result): Outcome =>
      Option.match(result, {
        onNone: () => ({ ok: false, error: `Check timed out after ${TIMEOUT_MS}ms` }),
        onSome: (outcome) => outcome,
      }),
    ),
  )
})

function utf8Decode(bytes: Uint8Array): string {
  const text = new TextDecoder("utf-8").decode(bytes)
  return text.endsWith("\uFFFD") ? text.slice(0, -1) : text
}
