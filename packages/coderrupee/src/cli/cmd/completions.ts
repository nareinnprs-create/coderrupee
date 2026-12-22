import { cmd } from "./cmd"

export const SHELLS = ["bash", "zsh", "fish", "powershell", "sh", "pwsh"] as const
export type Shell = (typeof SHELLS)[number]

export const TOP_LEVEL_COMMANDS = [
  "acp",
  "api",
  "mcp",
  "attach",
  "run",
  "generate",
  "debug",
  "providers",
  "auth",
  "agent",
  "upgrade",
  "update",
  "doctor",
  "uninstall",
  "serve",
  "web",
  "models",
  "stats",
  "export",
  "import",
  "github",
  "pr",
  "session",
  "plugin",
  "plug",
  "db",
  "search-sessions",
  "market",
  "deploy",
  "voice",
  "start",
  "account-keys",
  "control-plane",
  "who",
  "share",
  "memory",
  "verify",
  "restore",
  "merge-coach",
  "crawl",
  "coverage",
  "service",
  "reload",
  "pair",
  "machine",
  "migrate",
  "mini",
  "completion",
] as const

const SUBCOMMANDS: Record<string, readonly string[]> = {
  service: ["start", "restart", "status", "stop", "get", "set", "unset", "password", "install-startup", "uninstall-startup"],
  session: ["list", "delete", "export", "import"],
  debug: ["agents", "config", "file", "heap-dump", "info", "lsp", "paths", "ripgrep", "scrap", "skill", "snapshot", "startup", "v2", "wait"],
  auth: ["list", "login", "logout", "export", "import", "switch"],
  providers: ["list", "login", "logout", "export", "import", "switch"],
  mcp: ["list", "add", "auth", "logout", "debug"],
  plugin: ["list", "add", "check", "update", "remove"],
  machine: ["add", "list", "remove", "update"],
  agent: ["create", "list"],
  upgrade: [],
  db: ["path"],
}

function subcommandMap() {
  return SUBCOMMANDS
}

export function normalizeShell(value: string | undefined): Shell {
  const raw = (value ?? "").trim().toLowerCase()
  if (raw === "pwsh") return "powershell"
  if (raw === "sh") return "sh"
  if (raw === "bash" || raw === "zsh" || raw === "fish" || raw === "powershell") return raw
  return "bash"
}

export function renderCompletions(shellInput: string | undefined, bin = "coderrupee") {
  const shell = normalizeShell(shellInput)
  const commands = TOP_LEVEL_COMMANDS.join(" ")
  const subs = subcommandMap()
  if (shell === "fish") {
    const lines = [
      `# fish completions for ${bin}`,
      `complete -c ${bin} -f`,
      ...TOP_LEVEL_COMMANDS.map(
        (command) =>
          `complete -c ${bin} -n "__fish_use_subcommand" -a "${command}" -d "coderrupee ${command}"`,
      ),
    ]
    for (const [command, list] of Object.entries(subs)) {
      for (const sub of list) {
        lines.push(
          `complete -c ${bin} -n "__fish_seen_subcommand_from ${command}" -a "${sub}" -d "coderrupee ${command} ${sub}"`,
        )
      }
    }
    return lines.join("\n") + "\n"
  }
  if (shell === "powershell") {
    const cases = Object.entries(subs)
      .filter(([, list]) => list.length)
      .map(([command, list]) => `        '${command}' { @(${list.map((item) => `'${item}'`).join(", ")}) }`)
      .join("\n")
    return `# PowerShell completions for ${bin}
using namespace System.Management.Automation
Register-ArgumentCompleter -Native -CommandName '${bin}' -ScriptBlock {
  param($wordToComplete, $commandAst, $cursorPosition)
  $elements = $commandAst.CommandElements
  $command = if ($elements.Count -gt 1) { $elements[1].Extent.Text } else { '' }
  $subcommands = @{
${cases}
  }
  $candidates = if ($subcommands.ContainsKey($command) -and $elements.Count -le 2) {
    $subcommands[$command]
  } elseif ($elements.Count -le 1) {
    @(${TOP_LEVEL_COMMANDS.map((item) => `'${item}'`).join(", ")})
  } else {
    @()
  }
  $candidates | Where-Object { $_ -like "$wordToComplete*" } | ForEach-Object {
    [CompletionResult]::new($_, $_, [CompletionResultType]::ParameterValue, $_)
  }
}
`
  }
  if (shell === "zsh") {
    const subCases = Object.entries(subs)
      .filter(([, list]) => list.length)
      .map(([command, list]) => `    ${command}) _values 'subcommand' ${list.map((item) => `'${item}'`).join(" ")} ;;`)
      .join("\n")
    return `#compdef ${bin}
# zsh completions for ${bin}
_${bin}() {
  local -a commands
  commands=(${TOP_LEVEL_COMMANDS.map((item) => `'${item}'`).join(" ")})
  if (( CURRENT == 2 )); then
    _describe 'command' commands
    return
  fi
  case "$words[2]" in
${subCases}
  esac
}
compdef _${bin} ${bin}
`
  }
  // bash and sh
  const subCases = Object.entries(subs)
    .filter(([, list]) => list.length)
    .map(([command, list]) => `    ${command}) COMPREPLY=( $(compgen -W "${list.join(" ")}" -- "$cur") ) ;;`)
    .join("\n")
  return `# ${shell === "sh" ? "sh" : "bash"} completions for ${bin}
_${bin}_completions() {
  local cur prev
  cur="\${COMP_WORDS[COMP_CWORD]}"
  prev="\${COMP_WORDS[COMP_CWORD-1]}"
  if [ "$COMP_CWORD" -eq 1 ]; then
    COMPREPLY=( $(compgen -W "${commands}" -- "$cur") )
    return 0
  fi
  case "$prev" in
${subCases}
    *) COMPREPLY=() ;;
  esac
  return 0
}
complete -F _${bin}_completions ${bin}
`
}

export function extractCompletionsArg(argv: readonly string[]) {
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]
    if (arg === "--completions") {
      const next = argv[index + 1]
      if (!next || next.startsWith("-")) throw new Error("--completions requires a shell: bash, zsh, fish, powershell, sh, or pwsh")
      return next
    }
    if (arg.startsWith("--completions=")) return arg.slice("--completions=".length)
  }
  return undefined
}

export const CompletionCommand = cmd({
  command: "completion [shell]",
  describe: "generate shell completion script",
  builder: (yargs) =>
    yargs
      .positional("shell", {
        type: "string",
        choices: SHELLS,
        describe: "shell to generate completions for (bash, zsh, fish, powershell, sh, pwsh)",
      }),
  handler: (args) => {
    const shell = args.shell ?? process.env.SHELL?.split(/[\\/]/).pop()
    process.stdout.write(renderCompletions(shell))
  },
})
