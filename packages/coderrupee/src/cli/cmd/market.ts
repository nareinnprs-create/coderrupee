import type { Argv } from "yargs"
import { Effect } from "effect"
import path from "path"
import { Global } from "@coderrupee/core/global"
import { UI } from "../ui"
import { cmd } from "./cmd"
import { CliError, effectCmd, fail } from "../effect-cmd"

export const DEFAULT_REGISTRY = "bundled"
export const REMOTE_REGISTRY = "https://coderrupee.opraiz.com/marketplace.json"

export type Entry = {
  name: string
  description?: string
  kind: "skill" | "mcp"
  url: string
}

export type Registry = { skills?: Array<Omit<Entry, "kind">>; mcp?: Array<Omit<Entry, "kind">> }

// Real MCP servers that can be configured without a hosted registry. The
// marketplace site is not deployed, so the default catalog ships in the CLI.
export const BUNDLED_REGISTRY: Registry = {
  mcp: [
    {
      name: "filesystem",
      description: "Read and write files under allowed directories",
      url: "https://www.npmjs.com/package/@modelcontextprotocol/server-filesystem",
    },
    {
      name: "github",
      description: "GitHub repositories, issues and pull requests",
      url: "https://www.npmjs.com/package/@modelcontextprotocol/server-github",
    },
    {
      name: "memory",
      description: "Knowledge graph persistent memory",
      url: "https://www.npmjs.com/package/@modelcontextprotocol/server-memory",
    },
    {
      name: "sequential-thinking",
      description: "Structured step-by-step reasoning",
      url: "https://www.npmjs.com/package/@modelcontextprotocol/server-sequential-thinking",
    },
    {
      name: "brave-search",
      description: "Web search through the Brave Search API",
      url: "https://www.npmjs.com/package/@modelcontextprotocol/server-brave-search",
    },
    {
      name: "everything",
      description: "Reference MCP server exercising every protocol feature",
      url: "https://www.npmjs.com/package/@modelcontextprotocol/server-everything",
    },
  ],
}

export function entries(registry: Registry): Entry[] {
  return [
    ...(registry.skills ?? []).map((item) => ({ ...item, kind: "skill" as const })),
    ...(registry.mcp ?? []).map((item) => ({ ...item, kind: "mcp" as const })),
  ]
}

export async function readRegistry(url: string): Promise<Registry> {
  if (!url || url === DEFAULT_REGISTRY) return BUNDLED_REGISTRY
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
  const text = await response.text()
  try {
    const parsed = JSON.parse(text) as unknown
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("expected a JSON object with skills/mcp arrays")
    }
    return parsed as Registry
  } catch (error) {
    throw new Error(
      `registry ${url} did not return a valid JSON catalog (${error instanceof Error ? error.message : String(error)}). Use --registry bundled for the built-in catalog.`,
    )
  }
}

async function getText(url: string): Promise<string> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
  const text = await response.text()
  if (!text.trim()) throw new Error(`registry entry returned an empty document: ${url}`)
  return text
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
    yargs.option("registry", {
      type: "string",
      default: DEFAULT_REGISTRY,
      describe: "registry JSON url, or 'bundled' for the built-in catalog",
    }),
  handler: Effect.fn("Cli.market.list")(function* (args: { registry: string }) {
    const all = yield* Effect.tryPromise({
      try: async () => entries(await readRegistry(args.registry)),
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
      .option("registry", {
        type: "string",
        default: DEFAULT_REGISTRY,
        describe: "registry JSON url, or 'bundled' for the built-in catalog",
      }),
  handler: Effect.fn("Cli.market.install")(function* (args: { name: string; registry: string }) {
    const all = yield* Effect.tryPromise({
      try: async () => entries(await readRegistry(args.registry)),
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

