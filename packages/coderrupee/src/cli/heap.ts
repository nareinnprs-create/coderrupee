import { Effect } from "effect"
import { Flag } from "@coderrupee/core/flag/flag"
import { Global } from "@coderrupee/core/global"
import { HeapSnapshot } from "@coderrupee/core/util/heap-snapshot"

const MINUTE = 60_000
const LIMIT = 2 * 1024 * 1024 * 1024

let timer: Timer | undefined
let armed = true

// Serializes the RSS timer and SIGUSR1 dumps through the shared writer's permit;
// armed only suppresses the RSS timer so a steady over-limit process does not
// re-dump every minute.
function snapshot() {
  return Effect.runPromise(HeapSnapshot.write(Global.Path.log)).catch(() => {})
}

export function start() {
  if (timer) return
  if (process.platform !== "win32") {
    process.on("SIGUSR1", () => {
      void snapshot()
    })
  }
  if (!Flag.CODERRUPEE_AUTO_HEAP_SNAPSHOT) return

  const run = async () => {
    const stat = process.memoryUsage()
    if (stat.rss <= LIMIT) {
      armed = true
      return
    }
    if (!armed) return
    armed = false
    await snapshot()
  }

  timer = setInterval(() => {
    void run()
  }, MINUTE)
  timer.unref?.()
}

export * as Heap from "./heap"
