import type { Argv } from "yargs"
import { Effect } from "effect"
import { EOL } from "node:os"
import { randomBytes, randomUUID } from "node:crypto"
import fs from "node:fs/promises"
import path from "node:path"
import { parse as parseJsonc } from "jsonc-parser"
import { Global } from "@coderrupee/core/global"
import { cmd } from "./cmd"
import { CliError, effectCmd, fail } from "../effect-cmd"
import { parseServerURL, resolveServerConnection } from "../server-connection"

const cliError = (error: unknown) => new CliError({ message: error instanceof Error ? error.message : String(error) })

export type MachineEntry = {
  name: string
  id: string
  reach: string
  token: string
  createdAt: string
  workerVersion?: string
}

export type MachineRegistry = { machines: MachineEntry[] }

export function machineStateFile(stateDir = Global.Path.state) {
  return process.env.CODERRUPEE_MACHINES_FILE || path.join(stateDir, "machines.json")
}

export function validateMachineName(name: string) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name)) {
    throw new Error(`Invalid machine name "${name}". Use letters, digits, dots, underscores or hyphens.`)
  }
  return name
}

export function machineJoinString(entry: Pick<MachineEntry, "name" | "reach" | "token">) {
  const url = new URL("coderrupee://machine/join")
  url.searchParams.set("name", entry.name)
  url.searchParams.set("reach", entry.reach)
  url.searchParams.set("token", entry.token)
  return url.href
}

export function machinesEnabledFrom(input: {
  env?: NodeJS.ProcessEnv
  configs?: readonly string[]
  isLocal?: boolean
}) {
  const env = input.env ?? process.env
  const flags = (env.CODERRUPEE_FLAGS ?? "").split(/[\s,]+/).filter(Boolean)
  if (flags.includes("machines") || flags.includes("all")) return true
  if (env.CODERRUPEE_EXPERIMENTAL_MACHINES === "1" || env.CODERRUPEE_EXPERIMENTAL_MACHINES === "true") return true
  if (input.isLocal) return true
  for (const text of input.configs ?? []) {
    try {
      const parsed = parseJsonc(text) as { experimental?: { machines?: unknown; flags?: Record<string, unknown> } }
      if (parsed?.experimental?.machines === true || parsed?.experimental?.flags?.machines === true) return true
    } catch {
      // Invalid config is reported by the config loader; ignore it for the flag check.
    }
  }
  return false
}

export async function machinesEnabled() {
  const configs: string[] = []
  for (const name of ["config.json", "coderrupee.json", "coderrupee.jsonc"]) {
    const file = path.join(Global.Path.config, name)
    const text = await fs.readFile(file, "utf8").catch(() => undefined)
    if (text) configs.push(text)
  }
  const { InstallationLocal } = await import("@coderrupee/core/installation/version")
  return machinesEnabledFrom({ configs, isLocal: InstallationLocal })
}

export async function readMachineRegistry(file = machineStateFile()): Promise<MachineRegistry> {
  const text = await fs.readFile(file, "utf8").catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return undefined
    throw error
  })
  if (text === undefined) return { machines: [] }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (error) {
    throw new Error(`Invalid machine registry at ${file}: ${error instanceof Error ? error.message : String(error)}`)
  }
  if (!raw || typeof raw !== "object" || !Array.isArray((raw as MachineRegistry).machines)) {
    throw new Error(`Invalid machine registry at ${file}: expected {"machines":[]}`)
  }
  return raw as MachineRegistry
}

export async function writeMachineRegistry(registry: MachineRegistry, file = machineStateFile()) {
  await fs.mkdir(path.dirname(file), { recursive: true })
  await fs.writeFile(file, JSON.stringify(registry, null, 2) + EOL, { mode: 0o600 })
}

export async function addMachine(
  input: { name: string; reach: string; replace?: boolean },
  file = machineStateFile(),
): Promise<MachineEntry> {
  const name = validateMachineName(input.name)
  const registry = await readMachineRegistry(file)
  const existing = registry.machines.find((item) => item.name === name)
  if (existing && !input.replace) {
    throw new Error(`Machine "${name}" already exists. Pass --replace to rotate its key.`)
  }
  const entry: MachineEntry = {
    name,
    id: existing?.id ?? randomUUID(),
    reach: input.reach,
    token: randomBytes(24).toString("base64url"),
    createdAt: new Date().toISOString(),
    ...(existing?.workerVersion ? { workerVersion: existing.workerVersion } : {}),
  }
  const machines = existing
    ? registry.machines.map((item) => (item.name === name ? entry : item))
    : [...registry.machines, entry]
  await writeMachineRegistry({ machines }, file)
  return entry
}

export async function removeMachine(name: string, file = machineStateFile()) {
  const registry = await readMachineRegistry(file)
  const next = registry.machines.filter((item) => item.name !== name)
  if (next.length === registry.machines.length) return false
  await writeMachineRegistry({ machines: next }, file)
  return true
}

const requireEnabled = Effect.fn("Cli.machine.requireEnabled")(function* () {
  if (process.env.CODERRUPEE_CLI_STANDALONE === "1") {
    return yield* fail("--standalone is not supported for machine commands; pass --server <url> instead")
  }
  if (!(yield* Effect.promise(() => machinesEnabled()))) {
    return yield* fail(
      'Remote machines are disabled. Enable the experimental "machines" flag in your global coderrupee.json ({"experimental":{"machines":true}}) or set CODERRUPEE_FLAGS=machines, then restart the background server.',
    )
  }
})

const MachineAddCommand = effectCmd({
  command: "add <name>",
  describe: "add a machine and print a one-time join string",
  instance: false,
  builder: (yargs: Argv) =>
    yargs
      .positional("name", { type: "string", demandOption: true, describe: "name of the machine" })
      .option("url", { type: "string", describe: "external HTTP(S) server URL to use in the join string" })
      .option("replace", {
        type: "boolean",
        default: false,
        describe: "replace the key of an already-paired machine",
      }),
  handler: Effect.fn("Cli.machine.add")(function* (args) {
    yield* requireEnabled()
    const reach = yield* Effect.try({
      try: () => (args.url ? parseServerURL(args.url) : undefined),
      catch: cliError,
    })
    const connection = reach
      ? undefined
      : yield* Effect.tryPromise({
          try: () => resolveServerConnection({ autostart: false }),
          catch: cliError,
        })
    const entry = yield* Effect.tryPromise({
      try: () =>
        addMachine({
          name: args.name,
          reach: reach ?? connection!.url,
          replace: Boolean(args.replace),
        }),
      catch: cliError,
    })
    process.stdout.write(
      [
        `Added machine "${entry.name}".`,
        `Reach: ${entry.reach}`,
        `Join string: ${machineJoinString(entry)}`,
        "Note: local machine registry mode; remote worker transport is not available in this build.",
        "",
      ].join(EOL),
    )
  }),
})

const MachineListCommand = effectCmd({
  command: "list",
  aliases: ["ls"],
  describe: "list machines",
  instance: false,
  handler: Effect.fn("Cli.machine.list")(function* () {
    yield* requireEnabled()
    const registry = yield* Effect.tryPromise({
      try: () => readMachineRegistry(),
      catch: cliError,
    })
    if (!registry.machines.length) {
      process.stdout.write("No machines registered." + EOL)
      return
    }
    const rows = registry.machines.map((item) => ({
      name: item.name,
      reach: item.reach,
      created: item.createdAt.slice(0, 10),
    }))
    const width = Math.max(4, ...rows.map((row) => row.name.length))
    process.stdout.write(
      [`${"NAME".padEnd(width)}  REACH  CREATED`, ...rows.map((row) => `${row.name.padEnd(width)}  ${row.reach}  ${row.created}`)].join(
        EOL,
      ) + EOL,
    )
  }),
})

const MachineRemoveCommand = effectCmd({
  command: "remove <name>",
  describe: "remove a machine",
  instance: false,
  builder: (yargs: Argv) =>
    yargs.positional("name", { type: "string", demandOption: true, describe: "name of the machine" }),
  handler: Effect.fn("Cli.machine.remove")(function* (args) {
    yield* requireEnabled()
    const removed = yield* Effect.tryPromise({
      try: () => removeMachine(args.name),
      catch: cliError,
    })
    if (!removed) return yield* fail(`No machine named "${args.name}".`)
    process.stdout.write(`Removed machine "${args.name}".` + EOL)
  }),
})

const MachineUpdateCommand = effectCmd({
  command: "update [name]",
  describe: "update a machine's worker",
  instance: false,
  builder: (yargs: Argv) =>
    yargs
      .positional("name", { type: "string", describe: "name of the machine" })
      .option("all", { type: "boolean", default: false, describe: "update every online machine" })
      .option("to", { type: "string", describe: "worker version to update to" })
      .option("force", {
        type: "boolean",
        default: false,
        describe: "stop running commands and port forwards instead of waiting for them",
      })
      .option("wait", { type: "boolean", default: false, describe: "wait until each machine reconnects" }),
  handler: Effect.fn("Cli.machine.update")(function* (args) {
    yield* requireEnabled()
    if (!args.name && !args.all) return yield* fail("Pass a machine name or --all.")
    const registry = yield* Effect.tryPromise({
      try: () => readMachineRegistry(),
      catch: cliError,
    })
    if (args.name && !registry.machines.some((item) => item.name === args.name)) {
      return yield* fail(`No machine named "${args.name}".`)
    }
    if (args.all && !registry.machines.length) return yield* fail("No machines registered.")
    return yield* fail(
      "Updating remote machine workers requires the paired worker transport, which is not available in this build (local registry mode).",
    )
  }),
})

export const MachineCommand = cmd({
  command: "machine",
  describe: "manage remote machines",
  builder: (yargs: Argv) =>
    yargs
      .command(MachineAddCommand)
      .command(MachineListCommand)
      .command(MachineRemoveCommand)
      .command(MachineUpdateCommand)
      .demandCommand(),
  async handler() {},
})
