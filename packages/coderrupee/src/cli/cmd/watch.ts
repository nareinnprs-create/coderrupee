import { Effect } from "effect"
import fs from "node:fs/promises"
import path from "path"
import { UI } from "../ui"
import { effectCmd, fail } from "../effect-cmd"
import { InstanceRef } from "@/effect/instance-ref"
import { Process } from "@/util/process"
import { buildPrompt, completeLines, errorPattern, matchErrors, shouldTrigger } from "./watch-logic"

const DEFAULT_INTERVAL_MS = 2_000

export const WatchCommand = effectCmd({
  command: "watch <file>",
  describe: "watch a log file for errors and start a fix session when any appear",
  instance: false,
  builder: (yargs) =>
    yargs
      .positional("file", { type: "string", demandOption: true })
      .option("pattern", { type: "string", describe: "error line regex (case-insensitive); default matches common error words" })
      .option("prompt", { type: "string", describe: "custom prompt text prepended to the detected errors" })
      .option("interval", { type: "number", describe: "poll interval in milliseconds", default: DEFAULT_INTERVAL_MS }),
  handler: Effect.fn("Cli.watch")(function* (args) {
    const ctx = yield* InstanceRef
    const directory = ctx?.worktree ?? process.cwd()
    const file = path.isAbsolute(args.file) ? args.file : path.resolve(directory, args.file)
    const pattern = errorPattern(args)
    if (!pattern) return yield* fail(`Invalid --pattern regex: ${args.pattern}`)
    const interval = Math.max(250, args.interval ?? DEFAULT_INTERVAL_MS)

    const stat = yield* Effect.promise(() => fs.stat(file).catch(() => undefined))
    if (!stat) return yield* fail(`File not found: ${file}`)

    let position = stat.size
    let remainder = ""
    let running = false
    let lastRun = 0

    UI.println(`Watching ${file} (every ${interval}ms). Press Ctrl+C to stop.`)
    while (true) {
      yield* Effect.sleep(interval)
      const next = yield* Effect.promise(() => fs.stat(file).catch(() => undefined))
      if (!next || next.size === position) continue

      // the log was rotated or truncated: start over from the top
      const start = next.size < position ? 0 : position
      const appended = yield* Effect.promise(() => Bun.file(file).slice(start, next.size).text().catch(() => ""))
      position = next.size

      const { lines, remainder: nextRemainder } = completeLines(remainder + appended)
      remainder = nextRemainder
      const matches = matchErrors(lines, pattern)
      if (matches.length === 0) continue
      if (!shouldTrigger({ running, lastRun }, Date.now())) {
        UI.println(UI.Style.TEXT_DIM + "errors detected; a fix session is active or cooling down, skipping")
        continue
      }
      running = true
      UI.println(`Errors detected:\n${matches.map((match) => `  ${match}`).join("\n")}`)
      yield* Effect.promise(() => Process.run(["coderrupee", "run", buildPrompt(file, matches, args.prompt)], { cwd: directory, nothrow: true }))
      lastRun = Date.now()
      running = false
    }
  }),
})
