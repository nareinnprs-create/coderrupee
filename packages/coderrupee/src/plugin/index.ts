import { LayerNode } from "@coderrupee/core/effect/layer-node"
import type {
  Hooks,
  PluginInput,
  Plugin as PluginInstance,
  PluginModule,
  WorkspaceAdapter as PluginWorkspaceAdapter,
} from "@coderrupee/plugin"
import { Config } from "@/config/config"
import { Permission } from "@/permission"
import type { SessionID } from "@/session/schema"
import { createCoderrupeeClient } from "@coderrupee/sdk"
import { ServerAuth } from "@/server/auth"
import { CodexAuthPlugin } from "./openai/codex"
import { Session } from "@/session/session"
import { NamedError } from "@coderrupee/core/util/error"
import { CopilotAuthPlugin } from "./github-copilot/copilot"
import { ModalPlugin } from "./modal/modal"
import { gitlabAuthPlugin } from "./gitlab/index.js"
import { PoeAuthPlugin } from "./poe/index.js"
import { CloudflareAIGatewayAuthPlugin, CloudflareWorkersAuthPlugin } from "./cloudflare"
import { AzureAuthPlugin } from "./azure"
import { DigitalOceanAuthPlugin } from "./digitalocean"
import { XaiAuthPlugin } from "./xai"
import { CerebrasPlugin } from "./cerebras"
import { SnowflakeCortexAuthPlugin } from "./snowflake-cortex"
import { Effect, Layer, Context, Schema } from "effect"
import { EffectBridge } from "@/effect/bridge"
import { InstanceState } from "@/effect/instance-state"
import { errorMessage } from "@/util/error"
import { Filesystem } from "@/util/filesystem"
import { PluginLoader } from "./loader"
import {
  parsePluginSpecifier,
  pluginSource,
  readPluginId,
  readPluginPackage,
  readV1Plugin,
  resolvePluginId,
} from "./shared"
import { Plugin as PluginInfo } from "@coderrupee/schema/plugin"
import { Agent } from "@coderrupee/schema/agent"
import { Command } from "@coderrupee/schema/command"
import { Model } from "@coderrupee/schema/model"
import { Provider } from "@coderrupee/schema/provider"
import { Skill } from "@coderrupee/schema/skill"
import { createHash } from "node:crypto"
import path from "node:path"
import { registerAdapter } from "@/control-plane/adapters"
import type { WorkspaceAdapter } from "@/control-plane/types"
import { RuntimeFlags } from "@/effect/runtime-flags"
import { EventV2Bridge } from "@/event-v2-bridge"
import { InstallationChannel } from "@coderrupee/core/installation/version"
import { builtinPlugins } from "./builtin"

type State = {
  hooks: Hooks[]
  plugins: PluginInfo.Info[]
  targets: Map<string, { target: string; options?: Record<string, unknown> }>
}

// Hook names that follow the (input, output) => Promise<void> trigger pattern
type TriggerName = {
  [K in keyof Hooks]-?: NonNullable<Hooks[K]> extends (input: any, output: any) => Promise<void> ? K : never
}[keyof Hooks]

export interface Interface {
  readonly trigger: <
    Name extends TriggerName,
    Input = Parameters<Required<Hooks>[Name]>[0],
    Output = Parameters<Required<Hooks>[Name]>[1],
  >(
    name: Name,
    input: Input,
    output: Output,
  ) => Effect.Effect<Output>
  readonly list: () => Effect.Effect<Hooks[]>
  readonly inventory: () => Effect.Effect<PluginInfo.Info[]>
  readonly gui: (id: string) => Effect.Effect<PluginInfo.GuiBundle | undefined>
  readonly init: () => Effect.Effect<void>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/Plugin") {}

// WebSocket transport rollout policy by release channel: pre-release channels get it by
// default to gather signal before a stable release; stable releases keep it opt-in via
// the experimentalWebSockets runtime flag until a full release cycle validates it.
const webSocketDefaultChannels = ["local", "dev", "beta"]

export function experimentalWebSocketsEnabled(input: { enabled: boolean; channel?: string }) {
  return input.enabled || webSocketDefaultChannels.includes(input.channel ?? InstallationChannel)
}

// Built-in plugins that are directly imported (not installed from npm)
function internalPlugins(flags: RuntimeFlags.Info): Array<{ id: string; plugin: PluginInstance }> {
  return [
    {
      id: "coderrupee.provider.openai",
      plugin: (input) =>
        CodexAuthPlugin(input, {
          experimentalWebSockets: experimentalWebSocketsEnabled({ enabled: flags.experimentalWebSockets }),
        }),
    },
    { id: "coderrupee.provider.github.copilot", plugin: CopilotAuthPlugin },
    { id: "coderrupee.provider.modal", plugin: ModalPlugin },
    { id: "coderrupee.provider.gitlab", plugin: gitlabAuthPlugin as unknown as PluginInstance },
    { id: "coderrupee.provider.poe", plugin: PoeAuthPlugin as unknown as PluginInstance },
    { id: "coderrupee.provider.cloudflare.workers.ai", plugin: CloudflareWorkersAuthPlugin },
    { id: "coderrupee.provider.cloudflare.ai.gateway", plugin: CloudflareAIGatewayAuthPlugin },
    { id: "coderrupee.provider.azure", plugin: AzureAuthPlugin },
    { id: "coderrupee.provider.digitalocean", plugin: DigitalOceanAuthPlugin },
    { id: "coderrupee.provider.snowflake.cortex", plugin: SnowflakeCortexAuthPlugin },
    { id: "coderrupee.provider.xai", plugin: XaiAuthPlugin },
    { id: "coderrupee.provider.cerebras", plugin: CerebrasPlugin },
    ...builtinPlugins,
  ]
}

function isServerPlugin(value: unknown): value is PluginInstance {
  return typeof value === "function"
}

function getServerPlugin(value: unknown) {
  if (isServerPlugin(value)) return value
  if (!value || typeof value !== "object" || !("server" in value)) return
  if (!isServerPlugin(value.server)) return
  return value.server
}

function getLegacyPlugins(mod: Record<string, unknown>) {
  const seen = new Set<unknown>()
  const result: PluginInstance[] = []

  for (const entry of Object.values(mod)) {
    if (seen.has(entry)) continue
    seen.add(entry)
    const plugin = getServerPlugin(entry)
    if (!plugin) throw new TypeError("Plugin export is not a function")
    result.push(plugin)
  }

  return result
}

async function applyPlugin(load: PluginLoader.Loaded, input: PluginInput, hooks: Hooks[]) {
  const plugin = readV1Plugin(load.mod, load.spec, "server", "detect")
  if (plugin) {
    await resolvePluginId(load.source, load.spec, load.target, readPluginId(plugin.id, load.spec), load.pkg)
    hooks.push(await (plugin as PluginModule).server(input, load.options))
    return
  }

  for (const server of getLegacyPlugins(load.mod)) {
    hooks.push(await server(input, load.options))
  }
}

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const events = yield* EventV2Bridge.Service
    const config = yield* Config.Service
    const flags = yield* RuntimeFlags.Service

    const permission = yield* Permission.Service
    const state = yield* InstanceState.make<State>(
      Effect.fn("Plugin.state")(function* (ctx) {
        const hooks: Hooks[] = []
        const bridge = yield* EffectBridge.make()

        function publishPluginError(message: string) {
          bridge.fork(events.publish(Session.Event.Error, { error: new NamedError.Unknown({ message }).toObject() }))
        }

        const { Server } = yield* Effect.promise(() => import("../server/server"))

        const serverUrl = Server.url
        const client = createCoderrupeeClient({
          baseUrl: serverUrl?.toString() ?? "http://localhost:4096",
          directory: ctx.directory,
          headers: ServerAuth.headers(),
          ...(serverUrl ? {} : { fetch: async (...args) => Server.Default().app.fetch(...args) }),
        })
        const cfg = yield* config.get()
        const input: PluginInput = {
          client,
          project: ctx.project,
          worktree: ctx.worktree,
          directory: ctx.directory,
          experimental_workspace: {
            register(type: string, adapter: PluginWorkspaceAdapter) {
              registerAdapter(ctx.project.id, type, adapter as WorkspaceAdapter)
            },
          },
          get serverUrl(): URL {
            return Server.url ?? new URL("http://localhost:4096")
          },
          // Bun.$ is only defined on the Bun runtime; under Node it stays undefined and
          // bun-types' Shell declaration is structurally but not nominally BunShell.
          // @ts-expect-error
          $: typeof Bun === "undefined" ? undefined : Bun.$,
          permission: {
            // Plugins can require approval for actions they take outside the normal tool flow
            // (6a7cedcbf1). Denials surface as errors carrying the reason; a plain rejection
            // propagates and ends the caller's step, matching built-in tool semantics.
            assert: (req: {
              sessionID: string
              permission: string
              patterns?: Array<string>
              metadata?: Record<string, unknown>
            }) =>
              bridge.promise(
                permission
                  .ask({
                    sessionID: req.sessionID as SessionID,
                    permission: req.permission,
                    patterns: req.patterns ?? ["*"],
                    metadata: req.metadata ?? {},
                    always: ["*"],
                    ruleset: [],
                  })
                  .pipe(
                    Effect.mapError((error) =>
                      new Error(
                        error instanceof Error && error.message ? error.message : "Permission denied",
                      ),
                    ),
                  ),
              ),
          },
        }

        const inventory: PluginInfo.Info[] = []
        const targets = new Map<string, { target: string; options?: Record<string, unknown> }>()
        const failed = new Map<string, PluginInfo.Info>()
        const recordFailure = (spec: string, target: string | undefined, message: string) => {
          const parsed = parsePluginSpecifier(spec)
          const local = pluginSource(spec) === "file"
          const id = local ? path.basename(spec) : parsed.pkg
          failed.set(spec, {
            id: PluginInfo.ID.make(id),
            source: local ? { type: "local" as const, path: target ?? spec } : { type: "package" as const, target: spec },
            features: { server: true as const },
            state: { status: "failed" as const, error: message },
          })
        }

        for (const entry of flags.disableDefaultPlugins ? [] : internalPlugins(flags)) {
          const result = yield* Effect.tryPromise({
            try: () => entry.plugin(input),
            catch: errorMessage,
          }).pipe(
            Effect.tapError((error) => Effect.logError("failed to load internal plugin", { name: entry.id, error })),
            Effect.match({
              onSuccess: (value) => ({ ok: true as const, value }),
              onFailure: (error) => ({ ok: false as const, error }),
            }),
          )
          if (result.ok) {
            hooks.push(result.value)
            inventory.push({
              id: PluginInfo.ID.make(entry.id),
              source: { type: "builtin" },
              features: { server: true },
              state: { status: "active" },
            })
          } else {
            inventory.push({
              id: PluginInfo.ID.make(entry.id),
              source: { type: "builtin" },
              features: { server: true },
              state: { status: "failed", error: result.error },
            })
          }
        }

        const plugins = flags.pure ? [] : (cfg.plugin_origins ?? [])
        if (plugins.length) yield* config.waitForDependencies()

        const loaded = yield* Effect.promise(() =>
          PluginLoader.loadExternal({
            items: plugins,
            kind: "server",
            finish: async (load) => {
              const pluginDef = (() => {
                try {
                  return readV1Plugin(load.mod, load.spec, "server", "detect")
                } catch {
                  return undefined
                }
              })()
              const declaredID = (() => {
                try {
                  return readPluginId((pluginDef as { id?: unknown } | undefined)?.id, load.spec)
                } catch {
                  return undefined
                }
              })()
              const id =
                declaredID ??
                (load.source === "npm"
                  ? (typeof load.pkg?.json.name === "string" ? load.pkg.json.name : parsePluginSpecifier(load.spec).pkg)
                  : path.basename(load.spec))
              const pkgExports =
                load.pkg && typeof load.pkg.json.exports === "object" && load.pkg.json.exports !== null
                  ? (load.pkg.json.exports as Record<string, unknown>)
                  : undefined
              const features = {
                server: true as const,
                ...(pkgExports && "./tui" in pkgExports ? { tui: true as const } : {}),
                ...(pkgExports && "./gui-experimental" in pkgExports ? { gui: true as const } : {}),
              }
              const options =
                load.options && typeof load.options === "object"
                  ? (load.options as Record<string, unknown>)
                  : undefined
              targets.set(id, { target: load.target, options })
              failed.delete(load.spec)
              inventory.push({
                id: PluginInfo.ID.make(id),
                source:
                  load.source === "npm"
                    ? {
                        type: "package",
                        target: load.spec,
                        ...(typeof load.pkg?.json.version === "string" ? { version: load.pkg.json.version } : {}),
                      }
                    : { type: "local", path: load.target },
                features,
                state: { status: "active" },
              })
              return load
            },
            report: {
              start(candidate) {},
              missing(candidate, _retry, message, resolved) {
                recordFailure(candidate.plan.spec, resolved?.target, message)
              },
              error(candidate, _retry, stage, error, resolved) {
                const spec = candidate.plan.spec
                const cause = error instanceof Error ? (error.cause ?? error) : error
                const message = stage === "load" ? errorMessage(error) : errorMessage(cause)

                if (stage === "install") {
                  const parsed = parsePluginSpecifier(spec)
                  recordFailure(spec, resolved?.target, message)
                  publishPluginError(`Failed to install plugin ${parsed.pkg}@${parsed.version}: ${message}`)
                  return
                }

                recordFailure(spec, resolved?.target, message)
                if (stage === "compatibility") {
                  publishPluginError(`Plugin ${spec} skipped: ${message}`)
                  return
                }

                if (stage === "entry") {
                  publishPluginError(`Failed to load plugin ${spec}: ${message}`)
                  return
                }

                publishPluginError(`Failed to load plugin ${spec}: ${message}`)
              },
            },
          }),
        )
        for (const load of loaded) {
          if (!load) continue

          // Keep plugin execution sequential so hook registration and execution
          // order remains deterministic across plugin runs.
          yield* Effect.tryPromise({
            try: () => applyPlugin(load, input, hooks),
            catch: (err) => {
              const message = errorMessage(err)
              return message
            },
          }).pipe(
            Effect.tapError((error) => Effect.logError("failed to load plugin", { path: load.spec, error })),
            Effect.catch((message) => {
              const index = inventory.findIndex(
                (item) => item.source.type === "package" && item.source.target === load.spec,
              )
              const entry = index === -1 ? undefined : inventory[index]
              if (entry) inventory[index] = { ...entry, state: { status: "failed", error: message } }
              publishPluginError(`Failed to load plugin ${load.spec}: ${message}`)
              return Effect.void
            }),
          )
        }
        inventory.push(...failed.values())

        // Notify plugins of current config
        for (const hook of hooks) {
          yield* Effect.tryPromise({
            try: () => Promise.resolve((hook as any).config?.(cfg)),
            catch: errorMessage,
          }).pipe(
            Effect.tapError((error) => Effect.logError("plugin config hook failed", { error })),
            Effect.ignore,
          )
        }

        for (const definition of [
          PluginInfo.Event.Updated,
          Agent.Event.Updated,
          Command.Event.Updated,
          Skill.Event.Updated,
          Provider.Event.Updated,
          Model.Event.Updated,
        ]) {
          yield* bridge.run(events.publish(definition, {})).pipe(Effect.catchCause(() => Effect.void))
        }

        const unsubscribe = yield* events.listen((event) => {
          if (event.location?.directory !== ctx.directory) return Effect.void
          return Effect.sync(() => {
            for (const hook of hooks) {
              void hook["event"]?.({ event: { id: event.id, type: event.type, properties: event.data } as any })
            }
          })
        })
        yield* Effect.addFinalizer(() => unsubscribe)

        yield* Effect.addFinalizer(() =>
          Effect.forEach(
            hooks,
            (hook) =>
              Effect.tryPromise({
                try: () => Promise.resolve(hook.dispose?.()),
                catch: errorMessage,
              }).pipe(
                Effect.tapError((error) => Effect.logError("plugin dispose hook failed", { error })),
                Effect.ignore,
              ),
            { discard: true },
          ),
        )

        return { hooks, plugins: inventory, targets }
      }),
    )

    const trigger = Effect.fn("Plugin.trigger")(function* <
      Name extends TriggerName,
      Input = Parameters<Required<Hooks>[Name]>[0],
      Output = Parameters<Required<Hooks>[Name]>[1],
    >(name: Name, input: Input, output: Output) {
      if (!name) return output
      const s = yield* InstanceState.get(state)
      for (const hook of s.hooks) {
        const fn = hook[name] as any
        if (!fn) continue
        yield* Effect.promise(async () => fn(input, output))
      }
      return output
    })

    const list = Effect.fn("Plugin.list")(function* () {
      const s = yield* InstanceState.get(state)
      return s.hooks
    })

    const inventory = Effect.fn("Plugin.inventory")(function* () {
      const s = yield* InstanceState.get(state)
      const seen = new Set<string>()
      return s.plugins.filter((item) => {
        const key =
          item.source.type === "builtin"
            ? `builtin:${item.id ?? ""}`
            : item.source.type === "local"
              ? `local:${item.source.path}`
              : item.source.type === "package"
                ? `package:${item.source.target}`
                : `other:${item.id ?? ""}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
    })

    const gui = Effect.fn("Plugin.gui")(function* (id: string) {
      const s = yield* InstanceState.get(state)
      const entry = s.targets.get(id)
      if (!entry) return undefined
      return yield* Effect.promise(async () => {
        const pkg = await readPluginPackage(entry.target).catch(() => undefined)
        if (!pkg) return undefined
        const exports = pkg.json.exports
        const raw =
          exports && typeof exports === "object"
            ? (() => {
                const value = (exports as Record<string, unknown>)["./gui-experimental"]
                if (typeof value === "string") return value
                if (value && typeof value === "object") {
                  const record = value as Record<string, unknown>
                  for (const key of ["import", "default", "require"]) {
                    if (typeof record[key] === "string") return record[key] as string
                  }
                }
                return undefined
              })()
            : undefined
        const resolved =
          raw === undefined
            ? undefined
            : raw.startsWith("file://")
              ? new URL(raw).pathname
              : path.isAbsolute(raw)
                ? raw
                : path.resolve(pkg.dir, raw)
        const file =
          resolved ??
          (
            await Promise.all(
              ["gui-experimental.cjs", "gui-experimental.js"].map(async (name) => {
                const candidate = path.join(pkg.dir, name)
                return (await Filesystem.exists(candidate)) ? candidate : undefined
              }),
            )
          ).find((item) => item !== undefined)
        if (!file) return undefined
        const code = await Filesystem.readText(file).catch(() => undefined)
        if (code === undefined) return undefined
        const options = JSON.parse(JSON.stringify(entry.options ?? {})) as Record<string, Schema.Json>
        const revision = createHash("sha256").update(code).update(JSON.stringify(options)).digest("hex")
        const directory = path.dirname(file)
        const manifest = path.relative(directory, file).replaceAll("\\", "/")
        return { directory, manifest, code, revision, options }
      })
    })

    const init = Effect.fn("Plugin.init")(function* () {
      yield* InstanceState.get(state)
    })

    return Service.of({ trigger, list, inventory, gui, init })
  }),
)

export const node = LayerNode.make({
  service: Service,
  layer: layer,
  deps: [EventV2Bridge.node, Config.node, RuntimeFlags.node, Permission.node],
})

export * as Plugin from "."
