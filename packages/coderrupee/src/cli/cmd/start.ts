import { Effect, Option, Schema } from "effect"
import { UI } from "../ui"
import { effectCmd, fail } from "../effect-cmd"
import { Config } from "@/config/config"
import { Process } from "@/util/process"
import { isRecord } from "@/util/record"
import { Template } from "./start/template"

export const StartCommand = effectCmd({
  command: "start <template> [message..]",
  describe: "start a session from a named template",
  builder: (yargs) =>
    yargs
      .positional("template", {
        type: "string",
        describe: "template name from the `templates` config map (built-ins like dep-upgrade also work)",
        demandOption: true,
      })
      .positional("message", {
        type: "string",
        array: true,
        default: [],
        describe: "extra instructions appended to the template kickoff prompt",
      }),
  handler: Effect.fn("Cli.start")(function* (args) {
    const config = yield* Config.Service
    const templates = (yield* config.get()).templates ?? {}
    const resolved = Template.resolve(templates, args.template)
    if (!resolved) {
      const names = Object.keys(templates)
      return yield* fail(
        names.length > 0
          ? `Unknown template "${args.template}". Available: ${names.join(", ")}`
          : `Unknown template "${args.template}". Add one under \`templates\` in your config.`,
      )
    }

    const prompt = [resolved.prompt, ...args.message].filter((part) => part.trim().length > 0).join("\n\n")
    const flags = [
      ...(resolved.agent ? ["--agent", resolved.agent] : []),
      ...(resolved.model ? ["--model", resolved.model] : []),
    ]
    // Interactive starts only work on a TTY; otherwise send one prompt and exit.
    const command = process.stdout.isTTY
      ? ["coderrupee", "--prompt", prompt, "--mini", ...flags]
      : ["coderrupee", "run", prompt, ...flags]

    const override = Template.budgetConfig(resolved.budget)
    const existing = process.env.CODERRUPEE_CONFIG_CONTENT
    const env: Record<string, string> = {}
    if (override) {
      const parsed = existing
        ? Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Unknown))(existing)
        : Option.none()
      const base = Option.isSome(parsed) && isRecord(parsed.value) ? parsed.value : {}
      if (existing && Option.isNone(parsed)) {
        UI.println(
          UI.Style.TEXT_WARNING_BOLD + "!",
          UI.Style.TEXT_NORMAL,
          "CODERRUPEE_CONFIG_CONTENT is not valid JSON; the template budget was not applied",
        )
      } else {
        const budget = isRecord(base.budget) ? base.budget : {}
        env.CODERRUPEE_CONFIG_CONTENT = JSON.stringify({ ...base, budget: { ...budget, ...override.budget } })
      }
    }

    UI.println(`Starting session from template "${resolved.name}"...`)
    const code = yield* Effect.promise(
      () =>
        Process.spawn(command, {
          stdin: "inherit",
          stdout: "inherit",
          stderr: "inherit",
          env: Object.keys(env).length > 0 ? env : undefined,
          cwd: process.cwd(),
        }).exited,
    )
    if (code !== 0) return yield* Effect.die(new Error(`coderrupee exited with code ${code}`))
  }),
})
