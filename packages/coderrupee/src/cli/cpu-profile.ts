export * as CpuProfile from "./cpu-profile"

import { Effect } from "effect"
import { mkdir } from "node:fs/promises"
import { Session } from "node:inspector"
import path from "node:path"

/**
 * Profiles the CPU for the lifetime of `effect` (serve) and writes a Chrome/DevTools
 * profile JSON to `file` when it stops. Uses the node inspector session so the process
 * needs no external tooling attached.
 */
export function run<A, E, R>(file: string, effect: Effect.Effect<A, E, R>) {
  const target = path.resolve(file)
  return Effect.acquireUseRelease(
    Effect.gen(function* () {
      yield* Effect.tryPromise({
        try: () => mkdir(path.dirname(target), { recursive: true }),
        catch: (cause) => (cause instanceof Error ? cause : new Error(String(cause))),
      })
      const session = new Session()
      session.connect()
      yield* command(session, "Profiler.enable")
      yield* command(session, "Profiler.start")
      yield* Effect.logInfo("CPU profile started", { path: target })
      return session
    }),
    () => effect,
    (session) =>
      stop(session, target).pipe(
        Effect.andThen(Effect.logInfo("CPU profile written", { path: target })),
        Effect.catchCause((cause) => Effect.logError("Failed to write CPU profile", { path: target, cause })),
      ),
  )
}

function stop(session: Session, target: string) {
  return Effect.callback<void, Error>((resume) => {
    session.post("Profiler.stop", (error: Error | null, result?: { profile?: object }) => {
      session.disconnect()
      if (error) return resume(Effect.fail(error))
      Bun.write(target, JSON.stringify(result?.profile ?? {})).then(
        () => resume(Effect.void),
        (cause: unknown) => resume(Effect.fail(cause instanceof Error ? cause : new Error(String(cause)))),
      )
    })
  })
}

function command(session: Session, method: "Profiler.enable" | "Profiler.start") {
  return Effect.callback<void, Error>((resume) => {
    session.post(method, (error: Error | null) => (error ? resume(Effect.fail(error)) : resume(Effect.void)))
  })
}
