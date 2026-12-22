import * as prompts from "@clack/prompts"
import { EOL } from "node:os"

const GLOBAL_VALUE_FLAGS = new Set([
  "--server",
  "--log-level",
  "--completions",
  "--provider",
  "-p",
  "--method",
  "-m",
  "--answer",
  "--model",
  "--agent",
  "--format",
  "--port",
  "--hostname",
  "--dir",
  "--attach",
  "--password",
  "--username",
  "--token",
  "--session",
  "-s",
  "--file",
  "-f",
  "--title",
  "--variant",
])

const GLOBAL_BOOLEAN_FLAGS = new Set(["--print-logs", "--pure", "--standalone"])

class Cancelled extends Error {}

function flagValue(args: readonly string[], names: readonly string[]) {
  for (let index = 0; index < args.length; index++) {
    const arg = args[index]!
    for (const name of names) {
      if (arg === name) {
        const next = args[index + 1]
        return next && !next.startsWith("-") ? next : undefined
      }
      if (arg.startsWith(name + "=")) return arg.slice(name.length + 1)
    }
  }
  return undefined
}

function positionalTokens(args: readonly string[]) {
  const tokens: string[] = []
  for (let index = 0; index < args.length; index++) {
    const arg = args[index]!
    if (arg === "--wizard") continue
    if (arg.startsWith("-")) {
      if (!arg.includes("=") && GLOBAL_VALUE_FLAGS.has(arg)) index++
      continue
    }
    tokens.push(arg)
  }
  return tokens
}

function globalPrefix(args: readonly string[]) {
  const prefix: string[] = []
  for (let index = 0; index < args.length; index++) {
    const arg = args[index]!
    if (arg === "--wizard") continue
    if (GLOBAL_BOOLEAN_FLAGS.has(arg)) {
      prefix.push(arg)
      continue
    }
    if (arg === "--server" || arg === "--log-level") {
      const next = args[index + 1]
      if (next && !next.startsWith("-")) {
        prefix.push(arg, next)
        index++
      }
      continue
    }
    if (arg.startsWith("--server=") || arg.startsWith("--log-level=")) prefix.push(arg)
  }
  return prefix
}

function guard<T>(value: T | symbol): T {
  if (prompts.isCancel(value)) throw new Cancelled()
  return value as T
}

async function askText(message: string, options: { placeholder?: string; initialValue?: string; validate?: (value: string) => string | undefined } = {}) {
  return guard(
    await prompts.text({
      message,
      placeholder: options.placeholder,
      initialValue: options.initialValue,
      validate: (value) => options.validate?.(value ?? ""),
    }),
  )
}

async function askConfirm(message: string, initialValue = false) {
  return guard(await prompts.confirm({ message, initialValue }))
}

async function askSelect(message: string, options: Array<{ label: string; value: string }>): Promise<string> {
  return guard(await prompts.select<string>({ message, options }))
}

async function runWizard(prefix: string[], tokens: string[]) {
  const message = await askText("What should CoderRupee do?", {
    validate: (value) => (value.trim() ? undefined : "Required"),
  })
  const model = await askText("Model (provider/model, optional)", { placeholder: "anthropic/claude-sonnet" })
  const agent = await askText("Agent (optional)", { placeholder: "build" })
  const format = await askSelect("Output format", [
    { label: "Formatted text", value: "default" },
    { label: "JSON events", value: "json" },
  ])
  const auto = await askConfirm("Auto-approve permissions that are not explicitly denied?", false)
  return [
    ...prefix,
    "run",
    ...(model.trim() ? ["--model", model.trim()] : []),
    ...(agent.trim() ? ["--agent", agent.trim()] : []),
    "--format",
    format,
    ...(auto ? ["--auto"] : []),
    message.trim(),
  ]
}

async function serveWizard(prefix: string[]) {
  const port = await askText("Port (0 picks a free port)", {
    initialValue: "4096",
    validate: (value) => {
      const number = Number(value)
      return Number.isInteger(number) && number >= 0 && number <= 65535 ? undefined : "Port must be 0-65535"
    },
  })
  const hostname = await askText("Hostname", { initialValue: "127.0.0.1" })
  const mdns = await askConfirm("Enable mDNS discovery?", false)
  const cors = await askText("Extra CORS origins (comma separated, optional)")
  return [
    ...prefix,
    "serve",
    "--port",
    port,
    "--hostname",
    hostname.trim() || "127.0.0.1",
    ...(mdns ? ["--mdns"] : []),
    ...cors
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .flatMap((origin) => ["--cors", origin]),
  ]
}

async function authWizard(prefix: string[], args: readonly string[], tokens: string[]) {
  const known = new Set(["list", "login", "logout", "switch", "export", "import"])
  const action = known.has(tokens[1] ?? "")
    ? tokens[1]!
    : await askSelect("Credential action", [
        { label: "Log in to a provider", value: "login" },
        { label: "Log out of a credential", value: "logout" },
        { label: "Switch the active credential", value: "switch" },
        { label: "List credentials", value: "list" },
      ])
  if (action === "list") return [...prefix, "auth", "list"]
  if (action === "login") {
    const provider = flagValue(args, ["--provider", "-p"]) ?? (await askText("Provider id or name (optional)", { placeholder: "anthropic" })).trim()
    const method = flagValue(args, ["--method", "-m"]) ?? (await askText("Login method id or label (optional)", { placeholder: "key" })).trim()
    return [
      ...prefix,
      "auth",
      "login",
      ...(provider ? ["--provider", provider] : []),
      ...(method ? ["--method", method] : []),
    ]
  }
  if (action === "logout" || action === "switch") {
    const provider = await askText("Provider id or name", {
      validate: (value) => (value.trim() ? undefined : "Required"),
    })
    const credential = await askText("Credential label or id (optional)")
    return [
      ...prefix,
      "auth",
      action,
      provider.trim(),
      ...(credential.trim() ? [credential.trim()] : []),
    ]
  }
  return [...prefix, "auth", action]
}

async function pluginWizard(prefix: string[], tokens: string[]) {
  const sub = tokens[1]
  if (sub && ["list", "check", "update", "remove"].includes(sub)) return [...prefix, "plugin", sub]
  const pkg = await askText("Plugin package name", {
    placeholder: "@coderrupee/plugin-example",
    validate: (value) => (value.trim() ? undefined : "Required"),
  })
  const global = await askConfirm("Install in the global config?", false)
  const force = await askConfirm("Replace an existing configured version?", false)
  return [
    ...prefix,
    "plugin",
    "add",
    pkg.trim(),
    ...(global ? ["--global"] : []),
    ...(force ? ["--force"] : []),
  ]
}

async function upgradeWizard(prefix: string[]) {
  const target = (await askText("Version to upgrade to (optional)", { placeholder: "2.6.7" })).trim()
  const method = await askSelect("Installation method", [
    { label: "Detect automatically", value: "auto" },
    { label: "npm", value: "npm" },
    { label: "pnpm", value: "pnpm" },
    { label: "bun", value: "bun" },
    { label: "yarn", value: "yarn" },
    { label: "curl", value: "curl" },
  ])
  const rollback = await askConfirm("Roll back to the previous version instead?", false)
  if (rollback) return [...prefix, "upgrade", "--rollback"]
  return [
    ...prefix,
    "upgrade",
    ...(target ? [target] : []),
    ...(method !== "auto" ? ["--method", method] : []),
  ]
}

async function modelsWizard(prefix: string[]) {
  const provider = (await askText("Filter by provider (optional)", { placeholder: "anthropic" })).trim()
  return [...prefix, "models", ...(provider ? [provider] : [])]
}

export async function applyWizard(args: readonly string[]): Promise<string[] | undefined> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    process.stderr.write("Wizard mode requires an interactive terminal (TTY)." + EOL)
    process.exitCode = 1
    return undefined
  }
  const prefix = globalPrefix(args)
  const tokens = positionalTokens(args)
  const command = tokens[0]
  try {
    if (!command) {
      const action = await askSelect("CoderRupee setup wizard", [
        { label: "Connect a provider", value: "auth" },
        { label: "Run a prompt", value: "run" },
        { label: "Start the server", value: "serve" },
        { label: "Check installation health", value: "doctor" },
        { label: "List available models", value: "models" },
        { label: "Start the CoderRupee TUI", value: "tui" },
      ])
      if (action === "auth") return await authWizard(prefix, args, ["auth"])
      if (action === "run") return await runWizard(prefix, tokens)
      if (action === "serve") return await serveWizard(prefix)
      if (action === "doctor") return [...prefix, "doctor"]
      if (action === "models") return await modelsWizard(prefix)
      return prefix
    }
    if (command === "run") return await runWizard(prefix, tokens)
    if (command === "serve") return await serveWizard(prefix)
    if (command === "auth" || command === "providers") return await authWizard(prefix, args, tokens)
    if (command === "plugin" || command === "plug") return await pluginWizard(prefix, tokens)
    if (command === "upgrade" || command === "update") return await upgradeWizard(prefix)
    if (command === "models") return await modelsWizard(prefix)
    if (command === "doctor") return [...prefix, "doctor"]
    process.stderr.write(`Wizard mode is not available for "${command}". Run \`coderrupee ${command} --help\` for its options.` + EOL)
    process.exitCode = 1
    return undefined
  } catch (error) {
    if (error instanceof Cancelled) return undefined
    process.stderr.write((error instanceof Error ? error.message : String(error)) + EOL)
    process.exitCode = 1
    return undefined
  }
}
