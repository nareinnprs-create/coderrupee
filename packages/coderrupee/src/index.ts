import yargs from "yargs"
import { hideBin } from "yargs/helpers"
import { RunCommand } from "./cli/cmd/run"
import { GenerateCommand } from "./cli/cmd/generate"
import { ConsoleCommand } from "./cli/cmd/account"
import { ProvidersCommand } from "./cli/cmd/providers"
import { AgentCommand } from "./cli/cmd/agent"
import { UpgradeCommand } from "./cli/cmd/upgrade"
import { UninstallCommand } from "./cli/cmd/uninstall"
import { ModelsCommand } from "./cli/cmd/models"
import { DoctorCommand } from "./cli/cmd/doctor"
import { UI } from "./cli/ui"
import { InstallationVersion } from "@coderrupee/core/installation/version"
import { FormatError } from "./cli/error"
import { ServeCommand } from "./cli/cmd/serve"
import { DebugCommand } from "./cli/cmd/debug"
import { StatsCommand } from "./cli/cmd/stats"
import { McpCommand } from "./cli/cmd/mcp"
import { GithubCommand } from "./cli/cmd/github"
import { ExportCommand } from "./cli/cmd/export"
import { ImportCommand } from "./cli/cmd/import"
import { AttachCommand } from "./cli/cmd/attach"
import { TuiThreadCommand } from "./cli/cmd/tui"
import { AcpCommand } from "./cli/cmd/acp"
import { EOL } from "os"
import { WebCommand } from "./cli/cmd/web"
import { PrCommand } from "./cli/cmd/pr"
import { SessionCommand } from "./cli/cmd/session"
import { DbCommand } from "./cli/cmd/db"
import { SearchSessionsCommand } from "./cli/cmd/search-sessions"
import { MarketCommand } from "./cli/cmd/market"
import { DeployCommand } from "./cli/cmd/deploy"
import { VoiceCommand } from "./cli/cmd/voice"
import { StartCommand } from "./cli/cmd/start"
import { AccountKeysCommand } from "./cli/cmd/account-keys"
import { ControlPlaneCommand } from "./cli/cmd/control-plane"
import { WhoCommand } from "./cli/cmd/who"
import { ShareCommand } from "./cli/cmd/share"
import { MemoryCommand } from "./cli/cmd/memory"
import { VerifyCommand } from "./cli/cmd/verify"
import { RestoreCommand } from "./cli/cmd/restore"
import { MergeCoachCommand } from "./cli/cmd/merge-coach"
import { CrawlCommand } from "./cli/cmd/crawl"
import { CoverageCommand } from "./cli/cmd/coverage"
import { errorMessage } from "./util/error"
import { PluginCommand } from "./cli/cmd/plug"
import { Heap } from "./cli/heap"
import { ApiCommand } from "./cli/cmd/api"
import { ReloadCommand } from "./cli/cmd/reload"
import { PairCommand } from "./cli/cmd/pair"
import { ServiceCommand } from "./cli/cmd/service"
import { MigrateCommand } from "./cli/cmd/migrate"
import { MachineCommand } from "./cli/cmd/machine"
import {
  CompletionCommand,
  SHELLS,
  TOP_LEVEL_COMMANDS,
  extractCompletionsArg,
  renderCompletions,
} from "./cli/cmd/completions"
import { MiniCommand } from "./cli/cmd/tui"
import { LOG_LEVELS, internalLogLevel, normalizeLogLevel } from "./cli/log-level"
import { formatVersion } from "./cli/version"
import { existsSync } from "node:fs"

const rawArgs = hideBin(process.argv)
const completionShell = (() => {
  try {
    return extractCompletionsArg(rawArgs)
  } catch (error) {
    process.stderr.write(errorMessage(error) + EOL)
    process.exit(1)
  }
})()
if (completionShell !== undefined) {
  process.stdout.write(renderCompletions(completionShell))
  process.exit(0)
}

// Like git's `--color[=when]`, `--worktree`/`-w` takes its optional name with
// `=`: the next argument is never consumed, so `run -w "fix it"` keeps the
// message positional.
let args = rawArgs.map((arg) =>
  arg === "--worktree" || arg === "-w"
    ? "--worktree=true"
    : arg.startsWith("-w=")
      ? "--worktree=" + arg.slice(3)
      : arg,
)

const helpRequested = args.includes("-h") || args.includes("--help")
const versionRequested = args.includes("-v") || args.includes("--version")
if (args.includes("--wizard") && !helpRequested && !versionRequested) {
  const { applyWizard } = await import("./cli/wizard")
  const next = await applyWizard(args)
  if (!next) process.exit(process.exitCode ?? 0)
  args = next
}

const KNOWN_COMMANDS = new Set<string>([...TOP_LEVEL_COMMANDS, "console"])
const ROOT_VALUE_FLAGS = new Set([
  "--log-level",
  "--server",
  "--completions",
  "--model",
  "-m",
  "--session",
  "-s",
  "--prompt",
  "-p",
  "--agent",
  "--replay-limit",
  "--port",
  "--hostname",
  "--mdns-domain",
  "--cors",
])
const unknownCommand = (() => {
  for (let index = 0; index < args.length; index++) {
    const arg = args[index]!
    if (arg === "--") break
    if (arg.startsWith("-")) {
      if (!arg.includes("=") && ROOT_VALUE_FLAGS.has(arg)) index++
      continue
    }
    if (KNOWN_COMMANDS.has(arg)) return undefined
    if (arg.startsWith(".") || arg.includes("/") || arg.includes("\\") || existsSync(arg)) return undefined
    return arg
  }
  return undefined
})()
if (unknownCommand) {
  process.stderr.write(
    `Unknown command: ${unknownCommand}. Run \`coderrupee --help\` to see available commands.${EOL}`,
  )
  process.exit(1)
}

function show(out: string) {
  const text = out.trimStart()
  if (!text.startsWith("coderrupee ")) {
    process.stdout.write(UI.logo() + EOL + EOL)
    process.stdout.write(text + EOL)
    return
  }
  process.stdout.write(out)
}

const cli = yargs(args)
  .parserConfiguration({ "populate--": true })
  .scriptName("coderrupee")
  .wrap(100)
  .help("help", "show help")
  .alias("help", "h")
  .version("version", "show version number", formatVersion(InstallationVersion))
  .alias("version", "v")
  .option("print-logs", {
    describe: "print logs to stderr",
    type: "boolean",
  })
  .option("log-level", {
    describe: "log level",
    type: "string",
    choices: [...LOG_LEVELS],
    coerce: (value: string) => value.toLowerCase(),
  })
  .option("pure", {
    describe: "run without external plugins",
    type: "boolean",
  })
  .option("server", {
    describe: "connect to a server URL instead of the background service",
    type: "string",
  })
  .option("standalone", {
    describe: "run with a private server instead of the background service",
    type: "boolean",
  })
  .option("completions", {
    describe: "print a shell completion script (bash, zsh, fish, powershell, sh, pwsh)",
    type: "string",
    choices: [...SHELLS],
  })
  .option("wizard", {
    describe: "start wizard mode for a command",
    type: "boolean",
  })
  .middleware(async (opts) => {
    if (opts.printLogs) process.env.CODERRUPEE_PRINT_LOGS = "1"
    if (opts.logLevel) {
      const level = normalizeLogLevel(String(opts.logLevel))
      if (!level) {
        throw new Error(`Invalid --log-level "${opts.logLevel}". Expected one of: ${LOG_LEVELS.join(", ")}`)
      }
      process.env.CODERRUPEE_LOG_LEVEL = internalLogLevel(level)
    }
    if (opts.pure) {
      process.env.CODERRUPEE_PURE = "1"
    }
    if (opts.server) process.env.CODERRUPEE_CLI_SERVER = opts.server
    if (opts.standalone) process.env.CODERRUPEE_CLI_STANDALONE = "1"

    Heap.start()

    process.env.AGENT = "1"
    process.env.OPENCODE = "1"
    process.env.CODERRUPEE = "1"
    process.env.CODERRUPEE_PID = String(process.pid)
  })
  .usage("")
  .command(CompletionCommand)
  .command(AcpCommand)
  .command(McpCommand)
  .command(TuiThreadCommand)
  .command(AttachCommand)
  .command(RunCommand)
  .command(GenerateCommand)
  .command(DebugCommand)
  .command(ConsoleCommand)
  .command(ProvidersCommand)
  .command(AgentCommand)
  .command(UpgradeCommand)
  .command(DoctorCommand)
  .command(UninstallCommand)
  .command(ServeCommand)
  .command(WebCommand)
  .command(ModelsCommand)
  .command(StatsCommand)
  .command(ExportCommand)
  .command(ImportCommand)
  .command(GithubCommand)
  .command(PrCommand)
  .command(SessionCommand)
  .command(PluginCommand)
  .command(DbCommand)
  .command(SearchSessionsCommand)
  .command(MarketCommand)
  .command(DeployCommand)
  .command(VoiceCommand)
  .command(StartCommand)
  .command(AccountKeysCommand)
  .command(ControlPlaneCommand)
  .command(WhoCommand)
  .command(ShareCommand)
  .command(MemoryCommand)
  .command(VerifyCommand)
  .command(RestoreCommand)
  .command(MergeCoachCommand)
  .command(CrawlCommand)
  .command(CoverageCommand)
  .command(ApiCommand)
  .command(ReloadCommand)
  .command(PairCommand)
  .command(ServiceCommand)
  .command(MachineCommand)
  .command(MigrateCommand)
  .command(MiniCommand)
  .fail((msg, err) => {
    if (msg) process.stderr.write(msg + EOL)
    if (
      msg?.startsWith("Unknown argument") ||
      msg?.startsWith("Not enough non-option arguments") ||
      msg?.startsWith("Invalid values:")
    ) {
      if (err) throw err
      cli.showHelp(show)
    }
    if (err) throw err
    process.exit(1)
  })
  .strict()

try {
  if (args.includes("-h") || args.includes("--help")) {
    await cli.parse(args, (err: Error | undefined, _argv: unknown, out: string) => {
      if (err) throw err
      if (!out) return
      show(out)
    })
  } else {
    await cli.parse()
  }
} catch (e) {
  const formatted = FormatError(e)
  if (formatted) UI.error(formatted)
  if (formatted === undefined) {
    UI.error("Unexpected error" + EOL)
    process.stderr.write(errorMessage(e) + EOL)
  }
  process.exitCode = 1
} finally {
  // Some subprocesses don't react properly to SIGTERM and similar signals.
  // Most notably, some docker-container-based MCP servers don't handle such signals unless
  // run using `docker run --init`.
  // Explicitly exit to avoid any hanging subprocesses.
  process.exit()
}
