import type { Argv } from "yargs"
import { Effect } from "effect"
import fs from "fs/promises"
import path from "path"
import { Process } from "@/util/process"
import { UI } from "../ui"
import { CliError, effectCmd, fail } from "../effect-cmd"

type Target = { command: string[]; kind: "workers" | "pages" }

async function exists(file: string) {
  return fs.access(file).then(() => true, () => false)
}

export async function detectTarget(dir: string, prod: boolean): Promise<Target | undefined> {
  const configs = ["wrangler.jsonc", "wrangler.json", "wrangler.toml"]
  for (const file of configs) {
    if (!(await exists(path.join(dir, file)))) continue
    // Pages projects deploy an assets directory; Workers deploy the config itself.
    const assets = path.join(dir, "public")
    if (await exists(assets))
      return { kind: "pages", command: ["bunx", "wrangler", "pages", "deploy", "public", ...(prod ? ["--prod"] : [])] }
    return { kind: "workers", command: ["bunx", "wrangler", "deploy", ...(prod ? [] : ["--dry-run"])] }
  }
  return undefined
}

export const DeployCommand = effectCmd({
  command: "deploy",
  describe: "deploy this project to Cloudflare Pages or Workers (with a confirmation gate)",
  builder: (yargs: Argv) =>
    yargs
      .option("dir", { type: "string", default: process.cwd(), describe: "project directory holding a wrangler config" })
      .option("prod", { type: "boolean", default: false, describe: "deploy to production instead of a preview" })
      .option("yes", { type: "boolean", default: false, describe: "skip the confirmation prompt" }),
  handler: Effect.fn("Cli.deploy")(function* (args: { dir: string; prod: boolean; yes: boolean }) {
    if (!process.env.CLOUDFLARE_API_TOKEN && !process.env.CLOUDFLARE_API_KEY) {
      return yield* fail(
        "CLOUDFLARE_API_TOKEN is not set. Create an API token at https://dash.cloudflare.com/profile/api-tokens and export it.",
      )
    }
    const target = yield* Effect.promise(() => detectTarget(args.dir, args.prod))
    if (!target) {
      return yield* fail(
        `no wrangler config found in ${args.dir}. Add a wrangler.toml or wrangler.jsonc for Pages or Workers.`,
      )
    }
    UI.println(`Deployment plan (${target.kind}, ${args.prod ? "production" : "preview"}):`)
    UI.println(`  ${target.command.join(" ")}`)
    if (!args.yes && process.stdin.isTTY) {
      UI.println("Deploy? [y/N]")
      const answer = yield* Effect.promise(() => new Promise<string>((resolve) => process.stdin.once("data", (data) => resolve(String(data).trim()))))
      if (answer.toLowerCase() !== "y") return yield* fail("deploy cancelled")
    } else if (!args.yes) {
      return yield* fail("pass --yes to deploy from a non-interactive shell")
    }
    const code = yield* Effect.tryPromise({
      try: () =>
        Process.spawn(target.command, {
          stdin: "inherit",
          stdout: "inherit",
          stderr: "inherit",
          cwd: args.dir,
        }).exited,
      catch: (error) =>
        new CliError({
          message: `Could not run ${target.command[0]}: ${error instanceof Error ? error.message : String(error)}. Install wrangler or ensure bunx is on PATH.`,
        }),
    })
    if (code !== 0) return yield* fail(`wrangler exited with code ${code}`)
    UI.println(`Deployed ${args.prod ? "to production" : "preview"}.`)
  }),
})

export * as Deploy from "./deploy"
