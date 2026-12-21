import { EOL } from "node:os"
import { Effect } from "effect"
import { effectCmd } from "../effect-cmd"
import { resolveServerConnection } from "../server-connection"

export const ReloadCommand = effectCmd({
  command: "reload",
  describe: "reload configuration in the running server",
  instance: false,
  handler: () =>
    Effect.gen(function* () {
      const connection = yield* Effect.tryPromise(() => resolveServerConnection())
      const response = yield* Effect.tryPromise(() =>
        fetch(new URL("/api/location/reload", connection.url), {
          method: "POST",
          headers: connection.headers,
        }),
      )
      if (!response.ok) {
        const body = yield* Effect.promise(() => response.text())
        return yield* Effect.fail(new Error(`Reload failed: HTTP ${response.status}${body ? ` ${body}` : ""}`))
      }
      process.stdout.write("Configuration reloaded" + EOL)
    }).pipe(
      Effect.catch((error) =>
        Effect.sync(() => {
          process.stderr.write((error instanceof Error ? error.message : String(error)) + EOL)
          process.exitCode = 1
        }),
      ),
    ),
})
