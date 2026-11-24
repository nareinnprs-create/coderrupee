import { Effect } from "effect"
import { appendFile, mkdir } from "node:fs/promises"
import path from "node:path"
import { effectCmd } from "../effect-cmd"
import { InstanceRef } from "@/effect/instance-ref"

/**
 * The repo's agent memory, at `.coderrupee/memory.md`, is injected into every turn. Keeping it a plain file means it
 * can be reviewed, diffed and committed like any other project convention.
 */
export const MemoryCommand = effectCmd({
  command: "memory <action> [text..]",
  describe: "show, add to or clear this repo's agent memory (action: show | add | clear)",
  builder: (yargs) =>
    yargs
      .positional("action", { choices: ["show", "add", "clear"] as const, demandOption: true })
      .positional("text", { describe: "the learning to add", type: "string" }),
  handler: Effect.fn("Cli.memory")(function* (args) {
    const ctx = yield* InstanceRef
    if (!ctx) return

    const file = path.join(ctx.directory, ".coderrupee", "memory.md")

    if (args.action === "show") {
      const text = yield* Effect.promise(() =>
        Bun.file(file)
          .text()
          .catch(() => ""),
      )

      console.log(text.trim() || "No memory yet. Add one with: coderrupee memory add \"<learning>\"")
      return
    }

    if (args.action === "clear") {
      yield* Effect.promise(() => Bun.write(file, ""))
      console.log(`Cleared ${file}`)
      return
    }

    const text = (args.text ?? []).join(" ").trim()
    if (!text) throw new Error('Pass the learning: coderrupee memory add "the api tests need --timeout 30000"')

    yield* Effect.promise(async () => {
      await mkdir(path.dirname(file), { recursive: true })
      await appendFile(file, `- ${text}\n`)
    })
    console.log(`Added to ${file}`)
  }),
})
