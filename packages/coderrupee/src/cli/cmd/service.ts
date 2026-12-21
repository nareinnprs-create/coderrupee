import { EOL } from "node:os"
import { Effect } from "effect"
import { effectCmd } from "../effect-cmd"
import {
  ensureService,
  getConfigValue,
  readConfig,
  removeRegistration,
  resolvePassword,
  serviceStatus,
  setConfigValue,
  stopService,
  unsetConfigValue,
  writeConfig,
} from "../service-registry"
import { installStartup, startupPlan, uninstallStartup } from "../service-startup"

function reportError(error: unknown) {
  process.stderr.write((error instanceof Error ? error.message : String(error)) + EOL)
  process.exitCode = 1
}

const StartCommand = effectCmd({
  command: "start",
  describe: "start the background server",
  instance: false,
  handler: () =>
    Effect.tryPromise(() => ensureService()).pipe(
      Effect.tap((url) => Effect.sync(() => process.stdout.write(url + EOL))),
      Effect.catch((error) => Effect.sync(() => reportError(error))),
    ),
})

const RestartCommand = effectCmd({
  command: "restart",
  describe: "restart the background server",
  instance: false,
  handler: () =>
    Effect.tryPromise(async () => {
      await stopService()
      return ensureService()
    }).pipe(
      Effect.tap((url) => Effect.sync(() => process.stdout.write(url + EOL))),
      Effect.catch((error) => Effect.sync(() => reportError(error))),
    ),
})

const StatusCommand = effectCmd({
  command: "status",
  describe: "show background server status",
  instance: false,
  handler: () =>
    Effect.tryPromise(() => serviceStatus({ requireVersion: true })).pipe(
      Effect.tap((status) =>
        Effect.promise(async () => {
          if (status.state === "running") {
            process.stdout.write(`running ${status.url}${EOL}`)
            return
          }
          if (status.stale && !status.reason?.includes("version")) await removeRegistration()
          process.stdout.write(`stopped${EOL}`)
        }),
      ),
      Effect.catch((error) => Effect.sync(() => reportError(error))),
    ),
})

const StopCommand = effectCmd({
  command: "stop",
  describe: "stop the background server",
  instance: false,
  handler: () =>
    Effect.tryPromise(() => stopService()).pipe(Effect.catch((error) => Effect.sync(() => reportError(error)))),
})

const GetCommand = effectCmd({
  command: "get [key] [name]",
  describe: "get service configuration",
  instance: false,
  builder: (yargs) =>
    yargs
      .positional("key", { type: "string", describe: "setting key (remote, port, hostname, password, env)" })
      .positional("name", { type: "string", describe: "environment variable name for env" }),
  handler: (args) =>
    Effect.tryPromise(() => getConfigValue(args.key, args.name)).pipe(
      Effect.tap((value) => Effect.sync(() => process.stdout.write(value + EOL))),
      Effect.catch((error) => Effect.sync(() => reportError(error))),
    ),
})

const SetCommand = effectCmd({
  command: "set <key> <value> [nested]",
  describe: "set service configuration",
  instance: false,
  builder: (yargs) =>
    yargs
      .positional("key", { type: "string", describe: "setting key (remote, port, hostname, password, env)" })
      .positional("value", { type: "string", describe: "value, or environment variable name for env" })
      .positional("nested", { type: "string", describe: "environment variable value for env" }),
  handler: (args) =>
    Effect.tryPromise(async () => {
      await stopService()
      await setConfigValue(String(args.key), String(args.value), args.nested)
    }).pipe(
      Effect.tap(() =>
        Effect.sync(() => {
          if (args.key === "remote" && args.value === "true") {
            process.stderr.write(
              "Remote access (OpenTunnel) is not supported in this build; the setting was saved without a tunnel." + EOL,
            )
          }
        }),
      ),
      Effect.catch((error) => Effect.sync(() => reportError(error))),
    ),
})

const UnsetCommand = effectCmd({
  command: "unset <key> [name]",
  describe: "unset service configuration",
  instance: false,
  builder: (yargs) =>
    yargs
      .positional("key", { type: "string", describe: "setting key (remote, port, hostname, password, env)" })
      .positional("name", { type: "string", describe: "environment variable name for env" }),
  handler: (args) =>
    Effect.tryPromise(async () => {
      await stopService()
      await unsetConfigValue(String(args.key), args.name)
    }).pipe(Effect.catch((error) => Effect.sync(() => reportError(error)))),
})

const PasswordCommand = effectCmd({
  command: "password [value]",
  describe: "get or set the server password",
  instance: false,
  builder: (yargs) => yargs.positional("value", { type: "string", describe: "new password" }),
  handler: (args) =>
    Effect.tryPromise(async () => {
      if (args.value !== undefined) {
        await stopService()
        const config = await readConfig()
        await writeConfig({ ...config, password: args.value })
        return
      }
      process.stdout.write((await resolvePassword()) + EOL)
    }).pipe(Effect.catch((error) => Effect.sync(() => reportError(error)))),
})

function printStartupPlan(plan: ReturnType<typeof startupPlan>, dryRun: boolean) {
  const lines = [
    `${dryRun ? "Would install" : "Install"} ${plan.description}`,
    ...plan.files.map((file) => `  write ${file.path}`),
    ...plan.commands.map((command) => `  run ${command.join(" ")}`),
  ]
  process.stdout.write(lines.join(EOL) + EOL)
}

const InstallStartupCommand = effectCmd({
  command: "install-startup",
  describe: "start the background server automatically at login (user-level)",
  instance: false,
  builder: (yargs) =>
    yargs.option("dry-run", {
      type: "boolean",
      default: false,
      describe: "show the startup entry that would be installed without changing the system",
    }),
  handler: (args) =>
    Effect.tryPromise(async () => {
      const plan = startupPlan()
      if (args["dry-run"]) {
        printStartupPlan(plan, true)
        return
      }
      await installStartup({ plan })
      printStartupPlan(plan, false)
    }).pipe(Effect.catch((error) => Effect.sync(() => reportError(error)))),
})

const UninstallStartupCommand = effectCmd({
  command: "uninstall-startup",
  describe: "remove the login startup entry",
  instance: false,
  builder: (yargs) =>
    yargs.option("dry-run", {
      type: "boolean",
      default: false,
      describe: "show the startup entry that would be removed without changing the system",
    }),
  handler: (args) =>
    Effect.tryPromise(async () => {
      const plan = startupPlan()
      if (args["dry-run"]) {
        const lines = [
          `Would remove ${plan.description}`,
          ...plan.removeCommands.map((command) => `  run ${command.join(" ")}`),
          ...plan.removeFiles.map((file) => `  remove ${file}`),
        ]
        process.stdout.write(lines.join(EOL) + EOL)
        return
      }
      await uninstallStartup({ plan })
      process.stdout.write(`Removed ${plan.description}${EOL}`)
    }).pipe(Effect.catch((error) => Effect.sync(() => reportError(error)))),
})

export const ServiceCommand = effectCmd({
  command: "service",
  describe: "manage the background server",
  instance: false,
  builder: (yargs) =>
    yargs
      .command(StartCommand)
      .command(RestartCommand)
      .command(StatusCommand)
      .command(StopCommand)
      .command(GetCommand)
      .command(SetCommand)
      .command(UnsetCommand)
      .command(PasswordCommand)
      .command(InstallStartupCommand)
      .command(UninstallStartupCommand)
      .demandCommand(),
  handler: () => Effect.void,
})
