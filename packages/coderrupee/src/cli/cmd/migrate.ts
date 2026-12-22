import type { Argv } from "yargs"
import { Effect, Schema } from "effect"
import { Database } from "@coderrupee/core/database/database"
import { Global } from "@coderrupee/core/global"
import { Auth } from "@/auth"
import { effectCmd } from "../effect-cmd"
import { cmd } from "./cmd"
import { discoverTargetUserData } from "@/migration/paths"
import {
  formatMigrationReport,
  formatStatus,
  openCodeStatus,
  runOpenCodeMigration,
  selectedSections,
} from "@/migration/opencode"
import type { SectionName } from "@/migration/util"

type MigrateOpenCodeArgs = {
  source?: string
  dryRun?: boolean
  yes?: boolean
  sessions?: boolean
  config?: boolean
  auth?: boolean
  preferences?: boolean
  browser?: boolean
  workspace?: boolean
  all?: boolean
  json?: boolean
  force?: boolean
  status?: boolean
}

const openCodeBuilder = (yargs: Argv) =>
  yargs
    .option("source", {
      type: "string",
      describe: "OpenCode directory (config/data/state) or a session export JSON file",
    })
    .option("dry-run", {
      type: "boolean",
      default: false,
      describe: "show what would be imported without writing anything",
    })
    .option("yes", {
      type: "boolean",
      default: false,
      describe: "confirm writes without prompting (required for --auth in non-interactive runs)",
    })
    .option("sessions", { type: "boolean", describe: "migrate sessions, messages and parts" })
    .option("config", { type: "boolean", describe: "migrate opencode.json/jsonc, tui.json and service.json" })
    .option("auth", { type: "boolean", describe: "migrate provider credentials (opt-in; never prints values)" })
    .option("preferences", { type: "boolean", describe: "migrate TUI kv.json, model.json and prompt history" })
    .option("browser", { type: "boolean", describe: "migrate browser history/profile data" })
    .option("workspace", { type: "boolean", describe: "migrate workspace metadata, tool output, repos and snapshots" })
    .option("all", { type: "boolean", describe: "migrate every safe section (auth still needs --auth)" })
    .option("json", { type: "boolean", default: false, describe: "print the report as JSON" })
    .option("force", { type: "boolean", default: false, describe: "overwrite conflicts and re-import existing rows" })
    .option("status", { type: "boolean", default: false, describe: "report what OpenCode data is available" })

export const MigrateOpenCodeCommand = effectCmd({
  command: "opencode",
  describe: "migrate OpenCode config, sessions, credentials, preferences, browser data and workspaces",
  instance: false,
  builder: openCodeBuilder,
  handler: Effect.fn("Cli.migrate.opencode")(function* (args: MigrateOpenCodeArgs) {
    const json = args.json === true
    if (args.status) {
      const status = yield* Effect.promise(() => openCodeStatus({ source: args.source }))
      process.stdout.write(json ? JSON.stringify(status, null, 2) + "\n" : formatStatus(status))
      return
    }

    const sections: SectionName[] = selectedSections({
      sessions: args.sessions,
      config: args.config,
      auth: args.auth,
      preferences: args.preferences,
      browser: args.browser,
      workspace: args.workspace,
      all: args.all,
    })
    const dryRun = args.dryRun === true
    const needsDatabase = !dryRun && (sections.includes("sessions") || sections.includes("workspace"))
    if (needsDatabase) {
      // Opening the database applies pending SQL migrations before importing rows.
      yield* Database.Service
    }

    const authService = sections.includes("auth") && !dryRun ? yield* Auth.Service : undefined
    const existingAuth = authService ? yield* authService.all().pipe(Effect.orDie) : {}
    const decodeCredential = Schema.decodeUnknownSync(Auth.Info)

    const confirmAuth = Effect.fnUntraced(function* () {
      if (args.yes === true) return true
      if (!process.stdin.isTTY) return false
      const prompts = yield* Effect.promise(() => import("@clack/prompts"))
      const result = yield* Effect.promise(() =>
        prompts.confirm({
          message: "Import OpenCode provider credentials into CoderRupee (OS keyring when available)?",
          initialValue: false,
        }),
      )
      return prompts.isCancel(result) ? false : result === true
    })

    const userDataDir = sections.includes("browser")
      ? yield* Effect.promise(() => discoverTargetUserData())
      : undefined

    const report = yield* Effect.promise(() =>
      runOpenCodeMigration({
        source: args.source,
        targets: {
          configDir: Global.Path.config,
          dataDir: Global.Path.data,
          stateDir: Global.Path.state,
          cacheDir: Global.Path.cache,
          dbPath: Database.path(),
          userDataDir,
        },
        dryRun,
        yes: args.yes === true,
        force: args.force === true,
        sections,
        existingAuth,
        writeCredential: authService
          ? async (providerID, info) => {
              const decoded = decodeCredential(info)
              await Effect.runPromise(authService.set(providerID, decoded))
            }
          : undefined,
        confirmAuth: () => Effect.runPromise(confirmAuth()),
      }),
    )

    if (json) process.stdout.write(JSON.stringify(report, null, 2) + "\n")
    else process.stdout.write(formatMigrationReport(report))
    if (report.totals.failed > 0) process.exitCode = 1
  }),
})

const applyMigrations = Effect.fn("Cli.migrate")(function* () {
  // Opening the database service applies pending SQL migrations.
  yield* Database.Service
})

export const MigrateCommand = cmd({
  command: "migrate",
  describe: "apply pending local database migrations or migrate data from OpenCode",
  builder: (yargs) => yargs.command(MigrateOpenCodeCommand),
  async handler() {
    const { AppRuntime } = await import("@/effect/app-runtime")
    await AppRuntime.runPromise(applyMigrations())
    process.stdout.write("Migrations complete" + "\n")
  },
})
