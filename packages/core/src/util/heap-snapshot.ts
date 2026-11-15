export * as HeapSnapshot from "./heap-snapshot"

import { DateTime, Effect, Semaphore } from "effect"
import { mkdir, open } from "node:fs/promises"
import path from "node:path"

// One process-wide permit: the SIGUSR1 listener, the HTTP endpoint, and the RSS
// timer share it, so concurrent requests queue instead of serializing two heaps
// at once.
const lock = Semaphore.makeUnsafe(1)

/**
 * Writes a V8 heap snapshot of this process into `directory` and returns once the file is complete.
 * Blocks the event loop while the heap serializes. The file can contain secrets, so it is created
 * owner-only before the runtime writes into it.
 */
export const write = Effect.fn("HeapSnapshot.write")(function* (directory: string) {
  return yield* lock.withPermit(
    Effect.gen(function* () {
      const v8 = yield* Effect.tryPromise(() => import("node:v8"))
      const time = (yield* DateTime.nowAsDate).toISOString().replace(/[:.]/g, "")
      const file = path.join(directory, `heap-${process.pid}-${time}.heapsnapshot`)
      yield* Effect.tryPromise(async () => {
        await mkdir(directory, { recursive: true })
        const handle = await open(file, "wx", 0o600)
        await handle.close()
      })
      yield* Effect.logInfo("writing heap snapshot", { path: file })
      yield* Effect.try({ try: () => v8.writeHeapSnapshot(file), catch: (cause) => cause })
      yield* Effect.logInfo("heap snapshot written", { path: file })
      return { path: file, pid: process.pid }
    }),
  )
})
