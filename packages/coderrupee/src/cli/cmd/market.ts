import type { Argv } from "yargs"
import { Effect } from "effect"
import path from "path"
import { Global } from "@coderrupee/core/global"
import { UI } from "../ui"
import { cmd } from "./cmd"
import { CliError, effectCmd, fail } from "../effect-cmd"

export const DEFAULT_REGISTRY = "https://coderrupee.opraiz.com/marketplace.json"

export type Entry = {
  name: string
  description?: string
  kind: "skill" | "mcp"
  url: string
}

export type Registry = { skills?: Array<Omit<Entry, "kind">>; mcp?: Array<Omit<Entry, "kind">> }

export function entries(registry: Registry): Entry[] {
  return [
    ...(registry.skills ?? []).map((item) => ({ ...item, kind: "skill" as const })),
    ...(registry.mcp ?? []).map((item) => ({ ...item, kind: "mcp" as const })),
  ]
}

async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
  return response.json()
}

async function getText(url: string): Promise<string> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
  return response.text()
}

// Skill installs land in the user-global skills dir, which the skill scanner reads
// (`{skill,skills}/**/SKILL.md` under ~/.config/coderrupee). MCP installs print the
// config snippet; writing coderrupee.json from the CLI would risk clobbering edits.
const skillDir = () => path.join(Global.Path.config, "skills")

export const MarketListCommand = effectCmd({
  command: "list",
  describe: "list everything in the registry",
  instance: false,
  builder: (yargs: Argv) =>
    yargs.option("registry", { type: "string", default: DEFAULT_REGISTRY, describe: "registry JSON url" }),
  handler: Effect.fn("Cli.market.list")(function* (args: { registry: string }) {
    const all = yield* Effect.tryPromise({
      try: async () => entries((await getJson(args.registry)) as Registry),
      catch: (error) => new CliError({ message: `failed to read registry: ${error instanceof Error ? error.message : String(error)}` }),
    })
    if (all.length === 0) {
      UI.println("The registry is empty.")
      return
    }
    for (const entry of all) {
      UI.println(`${entry.name.padEnd(24)} ${entry.kind.padEnd(5)} ${entry.description ?? ""}`)
    }
  }),
})

export const MarketInstallCommand = effectCmd({
  command: "install <name>",
  describe: "install a skill from the registry",
  instance: false,
  builder: (yargs: Argv) =>
    yargs
      .positional("name", { type: "string", demandOption: true })
      .option("registry", { type: "string", default: DEFAULT_REGISTRY, describe: "registry JSON url" }),
  handler: Effect.fn("Cli.market.install")(function* (args: { name: string; registry: string }) {
    const all = yield* Effect.tryPromise({
      try: async () => entries((await getJson(args.registry)) as Registry),
      catch: (error) => new CliError({ message: `failed to read registry: ${error instanceof Error ? error.message : String(error)}` }),
    })
    const entry = all.find((item) => item.name === args.name)
    if (!entry) {
      const available = all.map((item) => item.name).join(", ")
      return yield* fail(
        available ? `unknown entry "${args.name}". Available: ${available}` : `unknown entry "${args.name}"`,
      )
    }
    yield* Effect.tryPromise({
      try: async () => {
        if (entry.kind === "skill") {
          const content = await getText(entry.url)
          const file = path.join(skillDir(), entry.name, "SKILL.md")
          await Bun.write(file, content)
          UI.println(`Installed skill ${entry.name} -> ${file}`)
          return
        }
        UI.println(
          `Add this to the \`mcp\` map in your coderrupee.json to enable ${entry.name}:`,
          `see ${entry.url} for the server definition.`,
        )
      },
      catch: (error) => new CliError({ message: error instanceof Error ? error.message : String(error) }),
    })
  }),
})

export const MarketCommand = cmd({
  command: "market",
  describe: "browse and install community skills and MCP servers",
  builder: (yargs: Argv) => yargs.command(MarketListCommand).command(MarketInstallCommand).demandCommand(),
  async handler() {},
})

export * as Market from "./market"

