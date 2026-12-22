export * as Config from "./config"

import { makeLocationNode } from "./effect/app-node"
import path from "path"
import { applyEdits, modify, type ParseError, parse, printParseErrorCode } from "jsonc-parser"
import { Context, Effect, Layer, Option, Schema } from "effect"
import { Permission } from "@coderrupee/schema/permission"
import { FSUtil } from "./fs-util"
import { Global } from "./global"
import { Location } from "./location"
import { Policy } from "./policy"
import { AbsolutePath } from "./schema"
import { ConfigAgent } from "./config/agent"
import { ConfigAttachments } from "./config/attachments"
import { ConfigCompaction } from "./config/compaction"
import { ConfigCommand } from "./config/command"
import { ConfigExperimental } from "./config/experimental"
import { ConfigFormatter } from "./config/formatter"
import { ConfigLSP } from "./config/lsp"
import { ConfigMCP } from "./config/mcp"
import { ConfigPlugin } from "./config/plugin"
import { ConfigProvider } from "./config/provider"
import { ConfigReference } from "./config/reference"
import { ConfigToolOutput } from "./config/tool-output"
import { ConfigWatcher } from "./config/watcher"
import { ConfigSession } from "./config/session"
import { ConfigV1 } from "./v1/config/config"
import { ConfigMigrateV1 } from "./v1/config/migrate"

export class Info extends Schema.Class<Info>("Config.Info")({
  $schema: Schema.optional(Schema.String).annotate({
    description: "JSON schema reference for configuration validation",
  }),
  shell: Schema.String.pipe(Schema.optional).annotate({
    description: "Default shell to use for terminal and shell tool execution",
  }),
  model: Schema.String.pipe(Schema.optional).annotate({
    description: "Default model to use when no session or agent model is selected",
  }),
  small_model: Schema.String.pipe(Schema.optional).annotate({
    description: "Small model used for lightweight tasks such as title generation",
  }),
  default_agent: Schema.String.pipe(Schema.optional).annotate({
    description: "Default primary agent to use when no session agent is selected",
  }),
  subagent_models: Schema.Struct({
    explore: Schema.optional(Schema.String),
    general: Schema.optional(Schema.String),
    background: Schema.optional(Schema.String),
  })
    .pipe(Schema.optional)
    .annotate({ description: "Model mapping for subagent roles in provider/model form" }),
  autoupdate: Schema.Union([Schema.Boolean, Schema.Literal("notify")])
    .pipe(Schema.optional)
    .annotate({
      description: "Automatically update or notify when a new version is available",
    }),
  share: Schema.Literals(["manual", "auto", "disabled"]).pipe(Schema.optional).annotate({
    description: "Control whether sessions may be shared manually, automatically, or not at all",
  }),
  enterprise: Schema.Struct({
    url: Schema.String.pipe(Schema.optional),
  })
    .pipe(Schema.optional)
    .annotate({
      description: "Enterprise sharing service configuration",
    }),
  username: Schema.String.pipe(Schema.optional).annotate({
    description: "Username displayed in conversations and used for telemetry identity",
  }),
  automations: Schema.Boolean.pipe(Schema.optional).annotate({
    description:
      "Run prompts, shell commands or Code Mode actions on a timer, on a cron schedule, or on push events. Defaults to true; set false to disable.",
  }),
  permissions: Permission.Ruleset.pipe(Schema.optional).annotate({
    description: "Ordered tool permission rules applied to agent tool use",
  }),
  agents: Schema.Record(Schema.String, ConfigAgent.Info).pipe(Schema.optional).annotate({
    description: "Named built-in agent overrides and custom agent definitions",
  }),
  snapshots: Schema.Boolean.pipe(Schema.optional).annotate({
    description: "Enable snapshots used for undo and revert behavior",
  }),
  watcher: ConfigWatcher.Info.pipe(Schema.optional).annotate({
    description: "Filesystem watcher configuration",
  }),
  formatter: ConfigFormatter.Info.pipe(Schema.optional).annotate({
    description: "Enable built-in formatters or configure formatter overrides",
  }),
  lsp: ConfigLSP.Info.pipe(Schema.optional).annotate({
    description: "Enable built-in language servers or configure server overrides",
  }),
  attachments: ConfigAttachments.Info.pipe(Schema.optional).annotate({
    description: "Attachment processing configuration",
  }),
  tool_output: ConfigToolOutput.Info.pipe(Schema.optional).annotate({
    description: "Tool output truncation thresholds",
  }),
  mcp: ConfigMCP.Info.pipe(Schema.optional).annotate({
    description: "MCP server configuration",
  }),
  compaction: ConfigCompaction.Info.pipe(Schema.optional).annotate({
    description: "Conversation compaction behavior",
  }),
  session: ConfigSession.Info.pipe(Schema.optional).annotate({
    description: "Session behavior",
  }),
  skills: Schema.String.pipe(Schema.Array, Schema.optional).annotate({
    description: "Additional paths or URLs to discover skills from",
  }),
  commands: Schema.Record(Schema.String, ConfigCommand.Info).pipe(Schema.optional).annotate({
    description: "Named slash command definitions",
  }),
  instructions: Schema.String.pipe(Schema.Array, Schema.optional).annotate({
    description: "Additional paths or URLs supplying ambient instructions",
  }),
  references: ConfigReference.Info.pipe(Schema.optional).annotate({
    description: "Named local directories or Git repositories available as external context",
  }),
  plugins: ConfigPlugin.Plugins.pipe(Schema.optional).annotate({
    description: "Ordered external plugin packages to load",
  }),
  experimental: ConfigExperimental.Experimental.pipe(Schema.optional),
  providers: Schema.Record(Schema.String, ConfigProvider.Info).pipe(Schema.optional),
  disabled_providers: Schema.String.pipe(Schema.Array, Schema.optional).annotate({
    description: "Disable providers that would otherwise be loaded automatically",
  }),
  enabled_providers: Schema.String.pipe(Schema.Array, Schema.optional).annotate({
    description: "When set, only these providers are offered",
  }),
  localModels: Schema.Struct({
    ollama: Schema.Struct({ url: Schema.String }).pipe(Schema.optional),
    lmstudio: Schema.Struct({ url: Schema.String }).pipe(Schema.optional),
  })
    .pipe(Schema.optional)
    .annotate({ description: "Local OpenAI-compatible model server presets" }),
  freeModel: Schema.Union([
    Schema.Struct({ provider: Schema.String, model: Schema.String }),
    Schema.Literals(["auto"]),
  ])
    .pipe(Schema.optional)
    .annotate({ description: "Free-model preset used before any API key is configured" }),
  router: Schema.Literals(["rupee-auto"])
    .pipe(Schema.optional)
    .annotate({ description: "Automatic model routing preset" }),
}) {}

export class Document extends Schema.Class<Document>("Config.Document")({
  type: Schema.Literal("document"),
  path: Schema.String.pipe(Schema.optional),
  info: Info,
}) {}

export class Directory extends Schema.Class<Directory>("Config.Directory")({
  type: Schema.Literal("directory"),
  path: AbsolutePath,
}) {}

export type Entry = Document | Directory

export function latest<K extends keyof Info>(entries: readonly Entry[], key: K): Info[K] | undefined {
  return entries
    .filter((entry): entry is Document => entry.type === "document")
    .findLast((entry) => entry.info[key] !== undefined)?.info[key]
}

export function parseJsonc(text: string): unknown {
  const errors: ParseError[] = []
  const value = parse(text, errors, { allowTrailingComma: true })
  if (errors.length) {
    throw new Error(errors.map((error) => printParseErrorCode(error.error)).join(", "))
  }
  return value
}

export function isDeleteMarker(value: unknown): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.keys(value).length === 1 &&
    (value as Record<string, unknown>).$delete === true
  )
}

// Config patches use `null` (or the explicit `{ "$delete": true }` marker) to remove a
// field or record entry; plain objects are applied recursively so untouched siblings stay.
export function patchJsonc(input: string, patch: unknown, path: string[] = []): string {
  const remove = patch === null || patch === undefined || isDeleteMarker(patch)
  if (remove) {
    if (path.length === 0) return input
    let exists = true
    let target: unknown = parse(input, [], { allowTrailingComma: true })
    for (const key of path) {
      if (Array.isArray(target)) target = target[Number(key)]
      else if (isRecord(target)) target = target[key]
      else exists = false
      if (!exists || target === undefined) {
        exists = false
        break
      }
    }
    // Deleting a path that is not present is a no-op (jsonc-parser throws when a parent is missing).
    if (!exists) return input
    const formattingOptions = { insertSpaces: true, tabSize: 2 }
    let result = applyEdits(input, modify(input, path, undefined, { formattingOptions }))
    // Drop parent objects that became empty after the deletion (for example the last
    // provider removed from `provider`), but never the document root.
    for (let parent = path.slice(0, -1); parent.length > 0; parent = parent.slice(0, -1)) {
      let node: unknown = parse(result, [], { allowTrailingComma: true })
      for (const key of parent) {
        if (!isRecord(node)) return result
        node = node[key]
      }
      if (!isRecord(node) || Object.keys(node).length > 0) return result
      result = applyEdits(result, modify(result, parent, undefined, { formattingOptions }))
    }
    return result
  }
  if (typeof patch === "object" && !Array.isArray(patch)) {
    const entries = Object.entries(patch)
    if (entries.length === 0) return input
    return entries.reduce((result, [key, value]) => patchJsonc(result, value, [...path, key]), input)
  }
  const edits = modify(input, path, patch, {
    formattingOptions: {
      insertSpaces: true,
      tabSize: 2,
    },
  })
  return applyEdits(input, edits)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

// V2 `providers` entries converted to the V1 `provider` shape. `null` tombstones are
// preserved so a patch can delete a provider or model through either config shape.
export function providersToV1(input: unknown): Record<string, Record<string, unknown> | null> | undefined {
  if (!isRecord(input)) return undefined
  const result: Record<string, Record<string, unknown> | null> = {}
  for (const [id, value] of Object.entries(input)) {
    if (value === null || isDeleteMarker(value)) {
      result[id] = null
      continue
    }
    if (!isRecord(value)) continue
    const api = isRecord(value.api) ? value.api : undefined
    const request = isRecord(value.request) ? value.request : undefined
    const options: Record<string, unknown> = {}
    if (api && isRecord(api.settings)) Object.assign(options, api.settings)
    if (api && typeof api.url === "string") options.baseURL = api.url
    if (request && isRecord(request.headers)) options.headers = { ...request.headers }
    if (request && isRecord(request.body)) options.body = { ...request.body }
    const provider: Record<string, unknown> = {}
    if (typeof value.name === "string") provider.name = value.name
    if (typeof value.canonical === "string") provider.canonical = value.canonical
    if (isRecord(value.discovery)) provider.discovery = { ...value.discovery }
    if (Array.isArray(value.env)) {
      provider.env = value.env.filter((item): item is string => typeof item === "string")
    }
    if (api && api.type === "aisdk" && typeof api.package === "string") provider.npm = api.package
    if (Object.keys(options).length) provider.options = options
    if (isRecord(value.models)) {
      const models: Record<string, unknown> = {}
      for (const [modelID, model] of Object.entries(value.models)) {
        if (model === null || isDeleteMarker(model)) models[modelID] = null
        else if (isRecord(model)) models[modelID] = modelToV1(model)
      }
      provider.models = models
    }
    result[id] = provider
  }
  return result
}

function modelToV1(model: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  if (typeof model.name === "string") result.name = model.name
  if (typeof model.family === "string") result.family = model.family
  const api = isRecord(model.api) ? model.api : undefined
  if (api && api.type === "aisdk" && typeof api.package === "string") {
    result.provider = {
      npm: api.package,
      ...(typeof api.url === "string" ? { api: api.url } : {}),
    }
  }
  const capabilities = isRecord(model.capabilities) ? model.capabilities : undefined
  if (capabilities) {
    if (typeof capabilities.tools === "boolean") result.tool_call = capabilities.tools
    if (typeof capabilities.temperature === "boolean") result.temperature = capabilities.temperature
    const modalities: Record<string, unknown> = {}
    if (Array.isArray(capabilities.input)) modalities.input = capabilities.input
    if (Array.isArray(capabilities.output)) modalities.output = capabilities.output
    if (Object.keys(modalities).length) result.modalities = modalities
  }
  const request = isRecord(model.request) ? model.request : undefined
  if (request && isRecord(request.headers)) result.headers = { ...request.headers }
  if (request && isRecord(request.body)) result.options = { ...request.body }
  if (isRecord(model.cost)) {
    const cache = isRecord(model.cost.cache) ? model.cost.cache : undefined
    if (typeof model.cost.input === "number" && typeof model.cost.output === "number") {
      result.cost = {
        input: model.cost.input,
        output: model.cost.output,
        ...(typeof cache?.read === "number" ? { cache_read: cache.read } : {}),
        ...(typeof cache?.write === "number" ? { cache_write: cache.write } : {}),
      }
    }
  }
  if (Array.isArray(model.cost)) {
    const base = model.cost.find((item) => isRecord(item) && !isRecord(item.tier)) ?? model.cost[0]
    const context = model.cost.find(
      (item) => isRecord(item) && isRecord(item.tier) && item.tier.size === 200_000,
    )
    if (isRecord(base) && typeof base.input === "number" && typeof base.output === "number") {
      const baseCache = isRecord(base.cache) ? base.cache : {}
      const cost: Record<string, unknown> = {
        input: base.input,
        output: base.output,
        ...(typeof baseCache.read === "number" ? { cache_read: baseCache.read } : {}),
        ...(typeof baseCache.write === "number" ? { cache_write: baseCache.write } : {}),
      }
      if (isRecord(context) && typeof context.input === "number" && typeof context.output === "number") {
        const contextCache = isRecord(context.cache) ? context.cache : {}
        cost.context_over_200k = {
          input: context.input,
          output: context.output,
          ...(typeof contextCache.read === "number" ? { cache_read: contextCache.read } : {}),
          ...(typeof contextCache.write === "number" ? { cache_write: contextCache.write } : {}),
        }
      }
      result.cost = cost
    }
  }
  const limit = isRecord(model.limit) ? model.limit : undefined
  if (limit && typeof limit.context === "number" && typeof limit.output === "number") {
    result.limit = {
      context: limit.context,
      output: limit.output,
      ...(typeof limit.input === "number" ? { input: limit.input } : {}),
    }
  }
  if (Array.isArray(model.variants)) {
    const variants: Record<string, unknown> = {}
    for (const variant of model.variants) {
      if (!isRecord(variant) || typeof variant.id !== "string") continue
      variants[variant.id] = isRecord(variant.body) ? { ...variant.body } : {}
    }
    if (Object.keys(variants).length) result.variants = variants
  }
  if (model.disabled === true) result.status = "deprecated"
  return result
}

function mergeConfigRecords(base: unknown, override: unknown): unknown {
  if (!isRecord(base) || !isRecord(override)) return override
  const result: Record<string, unknown> = { ...base }
  for (const [key, value] of Object.entries(override)) {
    result[key] = isRecord(value) && isRecord(base[key]) ? mergeConfigRecords(base[key], value) : value
  }
  return result
}

// Rewrites an existing document that mixes V2 `providers` with V1 `provider` into a
// single canonical V1 `provider` map (legacy entries deep-merged over V2 entries)
// and drops `providers`.
export function migrateProvidersPatch(value: unknown): Record<string, unknown> | undefined {
  if (!isRecord(value) || !isRecord(value.providers)) return undefined
  const converted = providersToV1(value.providers)
  if (!converted) return undefined
  const usable = Object.fromEntries(
    Object.entries(converted).filter(
      (entry): entry is [string, Record<string, unknown>] =>
        entry[1] !== null && Object.keys(entry[1]).length > 0,
    ),
  )
  if (Object.keys(usable).length === 0) return undefined
  const legacy = isRecord(value.provider) ? value.provider : {}
  const providers: Record<string, unknown> = { ...usable }
  for (const [id, entry] of Object.entries(legacy)) {
    providers[id] = id in providers ? mergeConfigRecords(providers[id], entry) : entry
  }
  const disabled = Object.entries(value.providers).flatMap(([id, item]) =>
    isRecord(item) && item.disabled === true ? [id] : [],
  )
  const previousDisabled = Array.isArray(value.disabled_providers)
    ? value.disabled_providers.filter((item): item is string => typeof item === "string")
    : []
  const mergedDisabled = [...new Set([...previousDisabled, ...disabled])]
  return {
    provider: providers,
    providers: null,
    ...(mergedDisabled.length ? { disabled_providers: mergedDisabled } : {}),
  }
}

// Paths that the V1 config loader rejects outright (currently only V2 permission rules).
export function v1UnsupportedPaths(input: unknown): string[][] {
  if (!isRecord(input)) return []
  const paths: string[][] = []
  if (Object.hasOwn(input, "permissions")) paths.push(["permissions"])
  for (const key of ["agents", "agent", "mode"]) {
    const agents = input[key]
    if (!isRecord(agents)) continue
    for (const [name, value] of Object.entries(agents)) {
      if (isRecord(value) && Object.hasOwn(value, "permissions")) paths.push([key, name, "permissions"])
    }
  }
  return paths
}

/**
 * Canonicalizes a config patch before it is applied to a file shared by V1 and V2
 * readers: V2 `providers` become V1 `provider` (tombstones preserved), `providers`
 * disabled flags become `disabled_providers`, and `shell: ""` clears the key.
 */
export function canonicalizePatch(input: unknown, existing?: unknown): Record<string, unknown> {
  if (!isRecord(input)) return {}
  const payload: Record<string, unknown> = { ...input }
  if (payload.shell === "") payload.shell = null
  if (payload.providers !== undefined) {
    const raw = payload.providers
    const converted = providersToV1(raw)
    delete payload.providers
    if (converted && Object.keys(converted).length > 0) {
      const legacy = isRecord(payload.provider) ? payload.provider : {}
      payload.provider = { ...converted, ...legacy }
    }
    if (isRecord(raw)) {
      const disable = Object.entries(raw).flatMap(([id, item]) =>
        isRecord(item) && item.disabled === true ? [id] : [],
      )
      const enable = Object.entries(raw).flatMap(([id, item]) =>
        isRecord(item) && item.disabled === false ? [id] : [],
      )
      if (disable.length > 0 || enable.length > 0) {
        const base = Array.isArray(payload.disabled_providers)
          ? payload.disabled_providers.filter((item): item is string => typeof item === "string")
          : isRecord(existing) && Array.isArray(existing.disabled_providers)
            ? existing.disabled_providers.filter((item): item is string => typeof item === "string")
            : []
        payload.disabled_providers = [...new Set([...base.filter((id) => !enable.includes(id)), ...disable])]
      }
    }
  }
  return payload
}

const validateDecodeOptions = { errors: "all", onExcessProperty: "ignore" } as const
const validateV1 = Schema.decodeUnknownOption(ConfigV1.Info, validateDecodeOptions)
const validateV2 = Schema.decodeUnknownOption(Info, validateDecodeOptions)

/**
 * Returns whether a merged document is safe to persist: no V1-incompatible V2 keys
 * (permission rules) and valid for its format.
 */
export function validateConfig(value: unknown): boolean {
  if (v1UnsupportedPaths(value).length > 0) return false
  if (ConfigMigrateV1.isV1(value)) {
    const v1 = validateV1(value)
    if (Option.isNone(v1)) return false
    return Option.isSome(validateV2(ConfigMigrateV1.migrate(v1.value)))
  }
  return Option.isSome(validateV2(value))
}

export interface Interface {
  /** Returns location config documents and supplemental directories from lowest to highest priority. */
  readonly entries: () => Effect.Effect<Entry[]>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/v2/Config") {}

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const fs = yield* FSUtil.Service
    const global = yield* Global.Service
    const location = yield* Location.Service
    const policy = yield* Policy.Service
    const names = ["coderrupee.json", "coderrupee.jsonc"]
    const decodeOptions = { errors: "all", onExcessProperty: "ignore" } as const
    const decodeInfo = Schema.decodeUnknownOption(Info, decodeOptions)
    const decodeV1Info = Schema.decodeUnknownOption(ConfigV1.Info, decodeOptions)

    const loadFile = Effect.fnUntraced(function* (filepath: string) {
      const text = yield* fs.readFileStringSafe(filepath)
      if (!text) return

      const errors: ParseError[] = []
      const input: unknown = parse(text, errors, { allowTrailingComma: true })
      if (errors.length) return

      const info = Option.getOrUndefined(
        ConfigMigrateV1.isV1(input)
          ? decodeV1Info(input).pipe(Option.map(ConfigMigrateV1.migrate), Option.flatMap(decodeInfo))
          : decodeInfo(input),
      )
      if (!info) return
      return new Document({ type: "document", path: filepath, info })
    })

    const loadDirectory = Effect.fnUntraced(function* (directory: AbsolutePath) {
      return [
        ...(yield* Effect.forEach(names, (file) => loadFile(path.join(directory, file))).pipe(
          Effect.map((configs) => configs.filter((config): config is Document => config !== undefined)),
        )),
        new Directory({ type: "directory", path: directory }),
      ]
    })

    const globalDirectory = AbsolutePath.make(global.config)
    const locationIsGlobal = path.resolve(location.directory) === path.resolve(global.config)
    // Read configuration once when this location opens. Later calls reuse these
    // values until the location is reopened.
    const discovered = locationIsGlobal
      ? []
      : yield* fs
          .up({
            targets: [".coderrupee", ...names.toReversed()],
            start: location.directory,
            stop: location.project.directory,
          })
          .pipe(Effect.orDie)
    const directories = [
      globalDirectory,
      ...discovered
        .filter((item) => path.basename(item) === ".coderrupee")
        .toReversed()
        .map((directory) => AbsolutePath.make(directory)),
    ]
    // A config closer to the opened directory should win over one higher up.
    // Search starts nearby, so reverse the results before applying them.
    const directPaths = discovered.filter((item) => path.basename(item) !== ".coderrupee").toReversed()
    const direct = yield* Effect.forEach(directPaths, loadFile).pipe(
      Effect.orDie,
      Effect.map((configs) => configs.filter((config): config is Document => config !== undefined)),
    )
    const supplementary = yield* Effect.forEach(directories, loadDirectory).pipe(Effect.orDie)
    // Apply general settings first and more specific settings last:
    // global config, project files, then `.coderrupee` files.
    const configs = [...(supplementary[0] ?? []), ...direct, ...supplementary.slice(1).flat()]
    // Rules use the opposite order so a user-global rule can override a
    // repository rule. Statement order inside each file stays unchanged.
    yield* policy.load(
      configs
        .filter((config): config is Document => config.type === "document")
        .toReversed()
        .flatMap((config) => config.info.experimental?.policies ?? []),
    )

    return Service.of({
      entries: Effect.fn("Config.entries")(function* () {
        return configs
      }),
    })
  }),
)

export const locationLayer = layer.pipe(Layer.provideMerge(Policy.locationLayer))

export const node = makeLocationNode({
  service: Service,
  layer,
  deps: [FSUtil.node, Global.node, Location.node, Policy.node],
})
