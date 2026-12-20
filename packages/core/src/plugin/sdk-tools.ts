export * as SdkPluginTools from "./sdk-tools"

import type { Context as PluginContext, Plugin } from "@coderrupee/plugin/effect/plugin"
import type { ToolDomain, ToolEditor } from "@coderrupee/plugin/effect/tool"
import { Tool } from "@coderrupee/schema/tool"
import { Effect, Exit, JsonSchema, Layer, Schema, SchemaRepresentation, Scope, Stream, Types } from "effect"
import { makeLocationNode } from "../effect/app-node"
import { ToolRegistry } from "../tool/registry"
import { Failure, make, type Content } from "../tool/tool"
import { Tools } from "../tool/tools"
import { SdkPlugins } from "./sdk"

const effectiveName = (tool: Tool.Info, fallbackNamespace?: string) => {
  const namespace = tool.options?.namespace ?? fallbackNamespace
  return namespace === undefined ? tool.name : `${namespace.replaceAll(".", "_")}_${tool.name}`
}

const schemas = new WeakMap<object, Schema.Codec<unknown, any, never, never>>()

const inputCodec = (schema: Tool.ValueSchema<unknown>): Schema.Codec<unknown, any, never, never> => {
  if (Schema.isSchema(schema)) return schema as Schema.Codec<unknown, any, never, never>
  if (typeof schema !== "object" || schema === null) return Schema.Json
  const cached = schemas.get(schema)
  if (cached) return cached
  const json = schema as JsonSchema.JsonSchema
  const draft =
    (typeof json.$schema === "string" && json.$schema.includes("draft-07")) || "definitions" in json
      ? JsonSchema.fromSchemaDraft07(json)
      : JsonSchema.fromSchemaDraft2020_12(json)
  const codec = Schema.make<Schema.Codec<unknown, any, never, never>>(
    SchemaRepresentation.fromJsonSchemaDocument(draft).ast,
  )
  schemas.set(schema, codec)
  return codec
}

const ResultSchema = Schema.Struct({
  output: Schema.Unknown,
  content: Schema.Array(Schema.Unknown),
})

const contentParts = (value: unknown): ReadonlyArray<unknown> => {
  if (typeof value === "string") return [{ type: "text", text: value }]
  return Array.isArray(value) ? value : []
}

const modelContent = (value: unknown): ReadonlyArray<Content> => {
  if (typeof value !== "object" || value === null || !("type" in value)) return []
  if (value.type === "text" && "text" in value && typeof value.text === "string")
    return [{ type: "text", text: value.text }]
  if (
    value.type === "file" &&
    "uri" in value &&
    typeof value.uri === "string" &&
    "mime" in value &&
    typeof value.mime === "string"
  ) {
    const match = /^data:[^,]*;base64,(.*)$/s.exec(value.uri)
    return [
      {
        type: "file",
        data: match?.[1] ?? "",
        mime: value.mime,
        ...("name" in value && typeof value.name === "string" ? { name: value.name } : {}),
      },
    ]
  }
  return []
}

const canonical = (tool: Tool.Info) =>
  make({
    description: tool.description,
    input: inputCodec(tool.input),
    output: ResultSchema,
    structured: Schema.Unknown,
    permission: tool.options?.permission,
    toStructuredOutput: ({ output }) => output.output,
    toModelOutput: ({ output }) => contentParts(output.content).flatMap(modelContent),
    execute: (input, context) =>
      tool
        .execute(input, {
          sessionID: context.sessionID,
          agent: context.agent,
          messageID: context.assistantMessageID,
          id: Tool.CallID.make(context.toolCallID),
          progress: context.progress ?? (() => Effect.void),
        })
        .pipe(
          Effect.map((result) => ({ output: result.output, content: contentParts(result.content) })),
          Effect.mapError((error) => new Failure({ message: error.message })),
        ),
  })

const layer = Layer.effectDiscard(
  Effect.gen(function* () {
    const sdk = yield* SdkPlugins.Service
    const tools = yield* Tools.Service
    const scope = yield* Scope.Scope
    const active = new Map<string, { readonly plugin: Plugin; readonly scope: Scope.Closeable }>()

    const start = (plugin: Plugin) =>
      Effect.gen(function* () {
        const current = active.get(plugin.id)
        if (current?.plugin === plugin) return
        if (current) yield* Scope.close(current.scope, Exit.void)
        const child = yield* Scope.fork(scope)
        const transform: ToolDomain["transform"] = (callback) =>
          Effect.gen(function* () {
            const parent = yield* Scope.Scope
            const registrationScope = yield* Scope.fork(parent)
            const entries = new Map<string, Tool.Info>()
            let namespace: string | undefined
            const editor: ToolEditor = {
              list: () => Array.from(entries, ([id, tool]) => ({ ...tool, id })),
              get: (id) => {
                const tool = entries.get(id)
                return tool ? { ...tool, id } : undefined
              },
              namespace: (value) => {
                namespace = value.name
              },
              add: (tool) => {
                entries.set(effectiveName(tool, namespace), tool)
              },
              update: (id, update) => {
                const tool = entries.get(id)
                if (!tool) return
                const draft = { ...tool } as Types.Mutable<Tool.Info>
                update(draft)
                entries.delete(id)
                entries.set(effectiveName(draft, namespace), draft)
              },
              remove: (id) => {
                entries.delete(id)
              },
            }
            yield* Effect.sync(() => callback(editor))
            if (entries.size > 0) {
              const registered = Object.fromEntries(
                Array.from(entries, ([name, tool]) => [name, canonical(tool)]),
              )
              yield* tools.register(registered).pipe(Scope.provide(registrationScope), Effect.orDie)
            }
            return { dispose: Scope.close(registrationScope, Exit.void) }
          })
        // shortcut: SDK plugins only receive the tool domain here; add the full effect plugin host when another SDK plugin needs it
        const context = {
          options: {},
          tool: {
            transform,
            list: () => Effect.succeed([]),
            reload: () => Effect.void,
            hook: () => Effect.succeed({ dispose: Effect.void }),
          },
        } as unknown as PluginContext
        const exit = yield* Effect.exit(plugin.effect(context).pipe(Scope.provide(child)))
        if (Exit.isFailure(exit)) {
          yield* Scope.close(child, exit)
          return yield* Effect.failCause(exit.cause)
        }
        active.set(plugin.id, { plugin, scope: child })
      })

    yield* Effect.forkScoped(sdk.changes.pipe(Stream.runForEach(start)), { startImmediately: true })
    const initial = yield* sdk.all()
    yield* Effect.forEach(initial, start)
    yield* Effect.addFinalizer(() =>
      Effect.forEach(active.values(), (item) => Scope.close(item.scope, Exit.void), { discard: true }).pipe(
        Effect.ensuring(Effect.sync(() => active.clear())),
      ),
    )
  }),
)

export const node = makeLocationNode({
  name: "sdk-plugin-tools",
  layer,
  deps: [SdkPlugins.node, ToolRegistry.toolsNode],
})
