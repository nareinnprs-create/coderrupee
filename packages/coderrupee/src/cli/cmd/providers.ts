import type { Argv } from "yargs"
import { Auth } from "../../auth"
import { cmd } from "./cmd"
import { CliError, effectCmd, fail } from "../effect-cmd"
import { UI } from "../ui"
import * as Prompt from "../effect/prompt"
import { ModelsDev } from "@coderrupee/core/models-dev"

import { map, pipe, sortBy, values } from "remeda"
import path from "path"
import os from "os"
import { Config } from "@/config/config"
import { Global } from "@coderrupee/core/global"
import { Plugin } from "../../plugin"
import type { Hooks } from "@coderrupee/plugin"
import { Process } from "@/util/process"
import { errorMessage } from "@/util/error"
import { text } from "node:stream/consumers"
import { Effect, Option, Schema } from "effect"
import { confirm, isCancel } from "@clack/prompts"
import { EOL } from "node:os"
import { parseCredentialsImport, serializeCredentials } from "../auth-transfer"
import { credentialLabel, matchCredential, parseAuthAnswers } from "../auth-accounts"
import { Credential } from "@coderrupee/core/credential"

export { parseCredentialsImport, serializeCredentials } from "../auth-transfer"
export { parseAuthAnswers } from "../auth-accounts"

type PluginAuth = NonNullable<Hooks["auth"]>

const promptValue = <Value>(value: Option.Option<Value>) => {
  if (Option.isNone(value)) return Effect.die(new UI.CancelledError())
  return Effect.succeed(value.value)
}

const put = Effect.fn("Cli.providers.put")(function* (key: string, info: Auth.Info) {
  const auth = yield* Auth.Service
  yield* Effect.orDie(auth.set(key, info))
})

const cliTry = <Value>(message: string, fn: () => PromiseLike<Value>) =>
  Effect.tryPromise({
    try: fn,
    catch: (error) => new CliError({ message: message + errorMessage(error) }),
  })

const handlePluginAuth = Effect.fn("Cli.providers.pluginAuth")(function* (
  plugin: { auth: PluginAuth },
  provider: string,
  methodName?: string,
  answers: Record<string, string> = {},
) {
  const index = yield* Effect.gen(function* () {
    if (!methodName) {
      if (plugin.auth.methods.length <= 1) return 0
      return yield* promptValue(
        yield* Prompt.select({
          message: "Login method",
          options: plugin.auth.methods.map((x, index) => ({
            label: x.label,
            value: index,
          })),
        }),
      )
    }
    const match = plugin.auth.methods.findIndex((x) => x.label.toLowerCase() === methodName.toLowerCase())
    if (match === -1) {
      return yield* fail(
        `Unknown method "${methodName}" for ${provider}. Available: ${plugin.auth.methods.map((x) => x.label).join(", ")}`,
      )
    }
    return match
  })
  const method = plugin.auth.methods[index]

  yield* Effect.sleep("10 millis")
  const inputs: Record<string, string> = {}
  if (method.prompts) {
    for (const prompt of method.prompts) {
      if (prompt.when) {
        const value = inputs[prompt.when.key]
        if (value === undefined) continue
        const matches = prompt.when.op === "eq" ? value === prompt.when.value : value !== prompt.when.value
        if (!matches) continue
      }
      if (prompt.condition && !prompt.condition(inputs)) continue
      if (answers[prompt.key] !== undefined) {
        inputs[prompt.key] = answers[prompt.key]
        continue
      }
      if (prompt.type === "select") {
        const value = yield* Prompt.select({
          message: prompt.message,
          options: prompt.options,
        })
        inputs[prompt.key] = yield* promptValue(value)
        continue
      }
      const value = yield* Prompt.text({
        message: prompt.message,
        placeholder: prompt.placeholder,
        validate: prompt.validate ? (v) => prompt.validate!(v ?? "") : undefined,
      })
      inputs[prompt.key] = yield* promptValue(value)
    }
  }

  if (method.type === "oauth") {
    const authorize = yield* cliTry("Failed to authorize: ", () => method.authorize(inputs))

    if (authorize.url) {
      yield* Prompt.log.info("Go to: " + authorize.url)
    }

    if (authorize.method === "auto") {
      if (authorize.instructions) {
        yield* Prompt.log.info(authorize.instructions)
      }
      const spinner = Prompt.spinner()
      yield* spinner.start("Waiting for authorization...")
      const result = yield* cliTry("Failed to authorize: ", () => authorize.callback())
      if (result.type === "failed") {
        yield* spinner.stop("Failed to authorize", 1)
      }
      if (result.type === "success") {
        const saveProvider = result.provider ?? provider
        if ("refresh" in result) {
          const { type: _, provider: __, refresh, access, expires, ...extraFields } = result
          yield* put(saveProvider, {
            type: "oauth",
            refresh,
            access,
            expires,
            ...extraFields,
          })
        }
        if ("key" in result) {
          yield* put(saveProvider, {
            type: "api",
            key: result.key,
            ...(result.metadata ? { metadata: result.metadata } : {}),
          })
        }
        yield* spinner.stop("Login successful")
      }
    }

    if (authorize.method === "code") {
      const code = yield* Prompt.text({
        message: "Paste the authorization code here: ",
        validate: (x) => (x && x.length > 0 ? undefined : "Required"),
      })
      const authorizationCode = yield* promptValue(code)
      const result = yield* cliTry("Failed to authorize: ", () => authorize.callback(authorizationCode))
      if (result.type === "failed") {
        yield* Prompt.log.error("Failed to authorize")
      }
      if (result.type === "success") {
        const saveProvider = result.provider ?? provider
        if ("refresh" in result) {
          const { type: _, provider: __, refresh, access, expires, ...extraFields } = result
          yield* put(saveProvider, {
            type: "oauth",
            refresh,
            access,
            expires,
            ...extraFields,
          })
        }
        if ("key" in result) {
          yield* put(saveProvider, {
            type: "api",
            key: result.key,
            ...(result.metadata ? { metadata: result.metadata } : {}),
          })
        }
        yield* Prompt.log.success("Login successful")
      }
    }

    yield* Prompt.outro("Done")
    return true
  }

  if (method.type === "api") {
    const key = yield* Prompt.password({
      message: "Enter your API key",
      validate: (x) => (x && x.length > 0 ? undefined : "Required"),
    })
    const apiKey = yield* promptValue(key)

    const metadata = Object.keys(inputs).length ? { metadata: inputs } : {}
    const authorizeApi = method.authorize
    if (!authorizeApi) {
      yield* put(provider, {
        type: "api",
        key: apiKey,
        ...metadata,
      })
      yield* Prompt.outro("Done")
      return true
    }

    const result = yield* cliTry("Failed to authorize: ", () => authorizeApi(inputs))
    if (result.type === "failed") {
      yield* Prompt.log.error("Failed to authorize")
    }
    if (result.type === "success") {
      const saveProvider = result.provider ?? provider
      const merged = { ...(metadata.metadata ?? {}), ...(result.metadata ?? {}) }
      yield* put(saveProvider, {
        type: "api",
        key: result.key ?? apiKey,
        ...(Object.keys(merged).length ? { metadata: merged } : {}),
      })
      yield* Prompt.log.success("Login successful")
    }
    yield* Prompt.outro("Done")
    return true
  }

  return false
})

export function resolvePluginProviders(input: {
  hooks: Hooks[]
  existingProviders: Record<string, unknown>
  disabled: Set<string>
  enabled?: Set<string>
  providerNames: Record<string, string | undefined>
}): Array<{ id: string; name: string }> {
  const seen = new Set<string>()
  const result: Array<{ id: string; name: string }> = []

  for (const hook of input.hooks) {
    if (!hook.auth) continue
    const id = hook.auth.provider
    if (seen.has(id)) continue
    seen.add(id)
    if (Object.hasOwn(input.existingProviders, id)) continue
    if (input.disabled.has(id)) continue
    if (input.enabled && !input.enabled.has(id)) continue
    result.push({
      id,
      name: input.providerNames[id] ?? id,
    })
  }

  return result
}

export const ProvidersCommand = cmd({
  command: "providers",
  aliases: ["auth"],
  describe: "manage AI providers and credentials",
  builder: (yargs) =>
    yargs
      .command(ProvidersListCommand)
      .command(ProvidersLoginCommand)
      .command(ProvidersLogoutCommand)
      .command(ProvidersExportCommand)
      .command(ProvidersImportCommand)
      .command(ProvidersSwitchCommand)
      .demandCommand(),
  async handler() {},
})

export const ProvidersListCommand = effectCmd({
  command: "list",
  aliases: ["ls"],
  describe: "list providers and credentials",
  // Lists global credentials + provider env vars; no project instance needed.
  instance: false,
  builder: (yargs) =>
    yargs.option("format", {
      type: "string",
      choices: ["default", "json"],
      default: "default",
      describe: "output format",
    }),
  handler: Effect.fn("Cli.providers.list")(function* (args) {
    const authSvc = yield* Auth.Service
    const modelsDev = yield* ModelsDev.Service

    const results = Object.entries(yield* Effect.orDie(authSvc.all())).sort(([a], [b]) => a.localeCompare(b))
    const database = yield* modelsDev.get()
    const activeEnvVars: Array<{ provider: string; envVar: string }> = []

    for (const [providerID, provider] of Object.entries(database)) {
      for (const envVar of provider.env) {
        if (process.env[envVar]) {
          activeEnvVars.push({
            provider: provider.name || providerID,
            envVar,
          })
        }
      }
    }

    if (args.format === "json") {
      process.stdout.write(
        JSON.stringify(
          {
            credentials: results.map(([providerID, result]) => ({
              id: providerID,
              name: database[providerID]?.name || providerID,
              type: result.type,
            })),
            environment: activeEnvVars,
          },
          null,
          2,
        ) +
          EOL,
      )
      return
    }

    UI.empty()
    const authPath = path.join(Global.Path.data, "auth.json")
    const homedir = os.homedir()
    const displayPath = authPath.startsWith(homedir) ? authPath.replace(homedir, "~") : authPath
    yield* Prompt.intro(`Credentials ${UI.Style.TEXT_DIM}${displayPath}`)

    for (const [providerID, result] of results) {
      const name = database[providerID]?.name || providerID
      yield* Prompt.log.info(`${name} ${UI.Style.TEXT_DIM}${result.type}`)
    }

    yield* Prompt.outro(`${results.length} credentials`)

    if (activeEnvVars.length > 0) {
      UI.empty()
      yield* Prompt.intro("Environment")

      for (const { provider, envVar } of activeEnvVars) {
        yield* Prompt.log.info(`${provider} ${UI.Style.TEXT_DIM}${envVar}`)
      }

      yield* Prompt.outro(`${activeEnvVars.length} environment variable` + (activeEnvVars.length === 1 ? "" : "s"))
    }
  }),
})

export const ProvidersExportCommand = effectCmd({
  command: "export [provider]",
  describe: "export stored credentials as JSON (includes secrets)",
  instance: false,
  builder: (yargs) =>
    yargs
      .positional("provider", { type: "string", describe: "provider id to export (default: all)" })
      .option("yes", {
        alias: ["y"],
        type: "boolean",
        default: false,
        describe: "confirm printing credentials including secrets",
      }),
  handler: Effect.fn("Cli.providers.export")(function* (args) {
    const authSvc = yield* Auth.Service
    if (!args.yes) {
      if (!process.stdin.isTTY) {
        return yield* fail("Refusing to export credentials containing secrets without --yes")
      }
      const accepted = yield* Effect.promise(() =>
        confirm({ message: "Print stored credentials, including secrets, to stdout?" }),
      )
      if (isCancel(accepted) || !accepted) {
        return yield* fail("Export cancelled")
      }
    }
    const payload = serializeCredentials(yield* Effect.orDie(authSvc.all()), args.provider)
    process.stderr.write("Warning: the output contains secrets; redirect it to a file or pipe it to auth import" + EOL)
    process.stdout.write(payload)
  }),
})

export const ProvidersImportCommand = effectCmd({
  command: "import [file]",
  describe: "import credentials exported by auth export",
  instance: false,
  builder: (yargs) =>
    yargs
      .positional("file", { type: "string", describe: "JSON file to import (reads stdin when omitted)" })
      .option("yes", {
        alias: ["y"],
        type: "boolean",
        default: false,
        describe: "overwrite existing credentials without prompting",
      }),
  handler: Effect.fn("Cli.providers.import")(function* (args) {
    const authSvc = yield* Auth.Service
    if (!args.file && process.stdin.isTTY) {
      return yield* fail("Pipe auth export output into stdin or pass a file to import")
    }
    const text = yield* Effect.tryPromise({
      try: () => (args.file ? Bun.file(args.file).text() : Bun.stdin.text()),
      catch: (error) => new CliError({ message: `Failed to read credentials: ${errorMessage(error)}` }),
    })
    const incoming = yield* Effect.try({
      try: () => parseCredentialsImport(text),
      catch: (error) => new CliError({ message: errorMessage(error) }),
    })
    const existing = yield* Effect.orDie(authSvc.all())
    const conflicts = Object.keys(incoming).filter((key) => key in existing)
    if (conflicts.length && !args.yes) {
      if (!process.stdin.isTTY) {
        return yield* fail(
          `Import would overwrite ${conflicts.length} existing credential(s) (${conflicts.join(", ")}). Pass --yes to overwrite.`,
        )
      }
      const accepted = yield* Effect.promise(() =>
        confirm({
          message: `Overwrite ${conflicts.length} existing credential(s): ${conflicts.join(", ")}?`,
          initialValue: false,
        }),
      )
      if (isCancel(accepted) || !accepted) return yield* fail("Import cancelled")
    }
    for (const [providerID, info] of Object.entries(incoming)) {
      yield* Effect.orDie(authSvc.set(providerID, info))
    }
    const count = Object.keys(incoming).length
    process.stderr.write(`Imported ${count} ${count === 1 ? "credential" : "credentials"}` + EOL)
  }),
})

const credentialsFor = Effect.fn("Cli.providers.credentialsFor")(function* (provider: string) {
  const credentials = yield* Credential.Service
  const all = yield* credentials.all().pipe(Effect.orDie)
  return all.filter((item) => String(item.integrationID) === provider)
})

const resolveProvider = Effect.fn("Cli.providers.resolveProvider")(function* (input: string) {
  const authSvc = yield* Auth.Service
  const modelsDev = yield* ModelsDev.Service
  const configured = Object.keys(yield* Effect.orDie(authSvc.all()))
  if (configured.includes(input)) return input
  const database = yield* modelsDev.get()
  const byName = configured.find((id) => database[id]?.name?.toLowerCase() === input.toLowerCase())
  return byName
})

export const ProvidersSwitchCommand = effectCmd({
  command: "switch [provider] [credential]",
  describe: "switch the active account for a provider",
  instance: false,
  builder: (yargs) =>
    yargs
      .positional("provider", { type: "string", describe: "provider id or name to switch" })
      .positional("credential", { type: "string", describe: "credential label or id" }),
  handler: Effect.fn("Cli.providers.switch")(function* (args) {
    const credentials = yield* Credential.Service
    const provider = args.provider ? yield* resolveProvider(args.provider) : undefined
    if (args.provider && !provider) return yield* fail(`Unknown configured provider "${args.provider}"`)
    if (!provider) {
      if (!process.stdin.isTTY) {
        return yield* fail("Pass a provider and credential: coderrupee auth switch <provider> <credential>")
      }
      const all = yield* credentials.all().pipe(Effect.orDie)
      if (!all.length) return yield* fail("No stored credentials found")
      const selectedProvider = yield* promptValue(
        yield* Prompt.autocomplete({
          message: "Select provider",
          maxItems: 8,
          options: [...new Set(all.map((item) => String(item.integrationID)))].map((id) => ({ label: id, value: id })),
        }),
      )
      const items = all.filter((item) => String(item.integrationID) === selectedProvider)
      const selected = yield* promptValue(
        yield* Prompt.select({
          message: "Select credential",
          options: items.map((item) => ({ label: credentialLabel(item), value: item })),
        }),
      )
      yield* credentials.activate(selected.id).pipe(Effect.orDie)
      yield* Prompt.outro(`Switched ${selectedProvider} to ${selected.label}`)
      return
    }
    const items = yield* credentialsFor(provider)
    if (!items.length) {
      return yield* fail(
        `No stored credentials found for "${provider}". Run \`coderrupee auth login\` to add one; legacy single-credential auth entries cannot be switched.`,
      )
    }
    const target = args.credential
      ? matchCredential(items, args.credential)
      : items.length === 1
        ? items[0]
        : process.stdin.isTTY
          ? yield* promptValue(
              yield* Prompt.select({
                message: "Select credential",
                options: items.map((item) => ({ label: credentialLabel(item), value: item })),
              }),
            )
          : undefined
    if (!target) {
      if (args.credential) {
        return yield* fail(
          `Unknown credential "${args.credential}" for "${provider}". Available: ${items.map((item) => item.label).join(", ")}`,
        )
      }
      return yield* fail(
        `Provider "${provider}" has multiple credentials. Pass a credential label or id: ${items.map((item) => item.label).join(", ")}`,
      )
    }
    const activated = yield* credentials.activate(target.id).pipe(Effect.orDie)
    if (!activated) return yield* fail(`Could not activate credential "${target.label}" for "${provider}"`)
    process.stdout.write(`Switched ${provider} to ${target.label}${EOL}`)
  }),
})

export const ProvidersLoginCommand = effectCmd({
  command: "login [url]",
  describe: "log in to a provider",
  // URL login skips instance bootstrap, which would load remote config with the stale token and crash before re-auth.
  instance: (args) => !(args.url && /^https?:\/\//i.test(args.url)),
  builder: (yargs: Argv) =>
    yargs
      .positional("url", {
        describe: "provider id/name or well-known auth provider URL",
        type: "string",
      })
      .option("provider", {
        alias: ["p"],
        describe: "provider id or name to log in to (skips provider selection)",
        type: "string",
      })
      .option("method", {
        alias: ["m"],
        describe: "login method label (skips method selection)",
        type: "string",
      })
      .option("answer", {
        type: "string",
        array: true,
        describe: "pre-fill a login form field as key=value (repeatable)",
      }),
  handler: Effect.fn("Cli.providers.login")(function* (args) {
    const authSvc = yield* Auth.Service
    const answers = yield* Effect.try({
      try: () => parseAuthAnswers(args.answer as string[] | undefined),
      catch: (error) => new CliError({ message: errorMessage(error) }),
    })
    const target = args.url
    const providerArg = args.provider ?? (target && !/^https?:\/\//i.test(target) ? target : undefined)

    UI.empty()
    yield* Prompt.intro("Add credential")
    if (target && /^https?:\/\//i.test(target)) {
      const url = target.replace(/\/+$/, "")
      const wellknown = (yield* cliTry(`Failed to load auth provider metadata from ${url}: `, () =>
        fetch(`${url}/.well-known/coderrupee`).then((x) => x.json()),
      )) as {
        auth: { command: string[]; env: string }
      }
      yield* Prompt.log.info(`Running \`${wellknown.auth.command.join(" ")}\``)
      const abort = new AbortController()
      const proc = Process.spawn(wellknown.auth.command, { stdout: "pipe", stderr: "inherit", abort: abort.signal })
      if (!proc.stdout) {
        yield* Prompt.log.error("Failed")
        yield* Prompt.outro("Done")
        return
      }
      const [exit, token] = yield* cliTry("Failed to run auth provider command: ", () =>
        Promise.all([proc.exited, text(proc.stdout!)]),
      ).pipe(Effect.ensuring(Effect.sync(() => abort.abort())))
      if (exit !== 0) {
        yield* Prompt.log.error("Failed")
        yield* Prompt.outro("Done")
        return
      }
      yield* Effect.orDie(authSvc.set(url, { type: "wellknown", key: wellknown.auth.env, token: token.trim() }))
      yield* Prompt.log.success("Logged into " + url)
      yield* Prompt.outro("Done")
      return
    }

    const cfgSvc = yield* Config.Service
    const pluginSvc = yield* Plugin.Service
    const modelsDev = yield* ModelsDev.Service
    yield* Effect.ignore(modelsDev.refresh(true))

    const config = yield* cfgSvc.get()

    const disabled = new Set(config.disabled_providers ?? [])
    const enabled = config.enabled_providers ? new Set(config.enabled_providers) : undefined

    const allProviders = yield* modelsDev.get()
    const providers: Record<string, (typeof allProviders)[string]> = {}
    for (const [key, value] of Object.entries(allProviders)) {
      if ((enabled ? enabled.has(key) : true) && !disabled.has(key)) providers[key] = value
    }
    const hooks = yield* pluginSvc.list()

    const priority: Record<string, number> = {
      coderrupee: 0,
      openai: 1,
      "github-copilot": 2,
      google: 3,
      anthropic: 4,
      openrouter: 5,
      vercel: 6,
    }
    const pluginProviders = resolvePluginProviders({
      hooks,
      existingProviders: providers,
      disabled,
      enabled,
      providerNames: Object.fromEntries(Object.entries(config.provider ?? {}).map(([id, p]) => [id, p.name])),
    })
    const options = [
      ...pipe(
        providers,
        values(),
        sortBy(
          (x) => priority[x.id] ?? 99,
          (x) => x.name ?? x.id,
        ),
        map((x) => ({
          label: x.name,
          value: x.id,
          hint: {
            coderrupee: "recommended",
            openai: "ChatGPT Plus/Pro or API key",
          }[x.id],
        })),
      ),
      ...pluginProviders.map((x) => ({
        label: x.name,
        value: x.id,
        hint: "plugin",
      })),
    ]

    let provider: string
    if (providerArg) {
      const input = providerArg
      const byID = options.find((x) => x.value === input)
      const byName = options.find((x) => x.label.toLowerCase() === input.toLowerCase())
      const match = byID ?? byName
      if (!match) {
        return yield* fail(`Unknown provider "${input}"`)
      }
      provider = match.value
    } else {
      provider = yield* promptValue(
        yield* Prompt.autocomplete({
          message: "Select provider",
          maxItems: 8,
          options: [...options, { value: "other", label: "Other" }],
        }),
      )
    }

    const plugin = hooks.findLast((x) => x.auth?.provider === provider)
    if (plugin && plugin.auth) {
      const handled = yield* handlePluginAuth({ auth: plugin.auth! }, provider, args.method, answers)
      if (handled) return
    }

    if (provider === "other") {
      provider = (yield* promptValue(
        yield* Prompt.text({
          message: "Enter provider id",
          validate: (x) => (x && x.match(/^[0-9a-z-]+$/) ? undefined : "a-z, 0-9 and hyphens only"),
        }),
      )).replace(/^@ai-sdk\//, "")

      const customPlugin = hooks.findLast((x) => x.auth?.provider === provider)
      if (customPlugin && customPlugin.auth) {
        const handled = yield* handlePluginAuth({ auth: customPlugin.auth! }, provider, args.method, answers)
        if (handled) return
      }

      yield* Prompt.log.warn(
        `This only stores a credential for ${provider} - you will need configure it in coderrupee.json, check the docs for examples.`,
      )
    }

    if (provider === "amazon-bedrock") {
      yield* Prompt.log.info(
        "Amazon Bedrock authentication priority:\n" +
          "  1. Bearer token (AWS_BEARER_TOKEN_BEDROCK or /connect)\n" +
          "  2. AWS credential chain (profile, access keys, IAM roles, EKS IRSA)\n\n" +
          "Configure via coderrupee.json options (profile, region, endpoint) or\n" +
          "AWS environment variables (AWS_PROFILE, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_WEB_IDENTITY_TOKEN_FILE).",
      )
    }

    if (provider === "coderrupee") {
      yield* Prompt.log.info("Create an api key at https://coderrupee.opraiz.com/auth")
    }

    if (provider === "vercel") {
      yield* Prompt.log.info("You can create an api key at https://vercel.link/ai-gateway-token")
    }

    if (["cloudflare", "cloudflare-ai-gateway"].includes(provider)) {
      yield* Prompt.log.info(
        "Cloudflare AI Gateway can be configured with CLOUDFLARE_GATEWAY_ID, CLOUDFLARE_ACCOUNT_ID, and CLOUDFLARE_API_TOKEN environment variables. Read more: https://coderrupee.opraiz.com/docs/providers/#cloudflare-ai-gateway",
      )
    }

    const key = yield* Prompt.password({
      message: "Enter your API key",
      validate: (x) => (x && x.length > 0 ? undefined : "Required"),
    })
    const apiKey = yield* promptValue(key)
    yield* Effect.orDie(authSvc.set(provider, { type: "api", key: apiKey }))

    yield* Prompt.outro("Done")
  }),
})

export const ProvidersLogoutCommand = effectCmd({
  command: "logout [provider] [credential]",
  describe: "log out from a configured provider",
  builder: (yargs) =>
    yargs
      .positional("provider", {
        describe: "provider id or name to log out from",
        type: "string",
      })
      .positional("credential", {
        describe: "credential label or id to log out from",
        type: "string",
      }),
  // Removes a global auth credential; no project instance needed.
  instance: false,
  handler: Effect.fn("Cli.providers.logout")(function* (args) {
    const authSvc = yield* Auth.Service
    const modelsDev = yield* ModelsDev.Service
    const credentialSvc = yield* Credential.Service

    UI.empty()
    const all: Array<[string, Auth.Info]> = Object.entries(yield* Effect.orDie(authSvc.all()))
    yield* Prompt.intro("Remove credential")
    if (all.length === 0) {
      yield* Prompt.log.error("No credentials found")
      return
    }
    const database = yield* modelsDev.get()
    const options = all.map(([key, value]) => ({
      label: (database[key]?.name || key) + UI.Style.TEXT_DIM + " (" + value.type + ")",
      value: key,
    }))
    const provider = args.provider
      ? yield* resolveProvider(args.provider)
      : yield* promptValue(
          yield* Prompt.autocomplete({
            message: "Select provider",
            maxItems: 8,
            options,
          }),
        )
    if (!provider) return yield* fail(`Unknown configured provider "${args.provider}"`)
    const items = yield* credentialsFor(provider)
    if (args.credential) {
      const target = matchCredential(items, args.credential)
      if (!target) {
        return yield* fail(
          items.length
            ? `Unknown credential "${args.credential}" for "${provider}". Available: ${items.map((item) => item.label).join(", ")}`
            : `Provider "${provider}" has no stored credentials matching "${args.credential}"`,
        )
      }
      yield* credentialSvc.remove(target.id).pipe(Effect.orDie)
      const remaining = (yield* credentialSvc.all().pipe(Effect.orDie)).filter(
        (item) => String(item.integrationID) === provider,
      )
      if (!remaining.length) yield* Effect.orDie(authSvc.remove(provider))
      yield* Prompt.outro(`Logged out ${provider} (${target.label})`)
      return
    }
    if (items.length > 1) {
      if (!process.stdin.isTTY) {
        return yield* fail(
          `Provider "${provider}" has multiple credentials. Pass a credential label or id: ${items.map((item) => item.label).join(", ")}`,
        )
      }
      const target = yield* promptValue(
        yield* Prompt.select({
          message: "Select credential",
          options: items.map((item) => ({ label: credentialLabel(item), value: item })),
        }),
      )
      yield* credentialSvc.remove(target.id).pipe(Effect.orDie)
      const remaining = (yield* credentialSvc.all().pipe(Effect.orDie)).filter(
        (item) => String(item.integrationID) === provider,
      )
      if (!remaining.length) yield* Effect.orDie(authSvc.remove(provider))
      yield* Prompt.outro(`Logged out ${provider} (${target.label})`)
      return
    }
    yield* Effect.orDie(authSvc.remove(provider))
    yield* Prompt.outro("Logout successful")
  }),
})
