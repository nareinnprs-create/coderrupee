export * as CommandV2 from "./command"

import { makeLocationNode } from "./effect/app-node"
import { Context, Effect, Layer, Types } from "effect"
import { Command } from "@coderrupee/schema/command"
import { State } from "./state"

export const Info = Command.Info
export type Info = Command.Info

const argsRegex = /(?:\[Image\s+\d+\]|"[^"]*"|'[^']*'|[^\s"']+)/gi
const placeholderRegex = /\$(\d+)/g
const quoteTrimRegex = /^["']|["']$/g
const shellRegex = /!`([^`]+)`/g

/**
 * Expands a command template the way the legacy engine does: `$1`..`$n` from the tokenized
 * arguments, `$ARGUMENTS` verbatim, an appended argument block when the template has neither,
 * and each `!`command`` replaced by its output.
 */
export const expand = Effect.fn("CommandV2.expand")(function* (input: {
  template: string
  text: string
  run: (command: string) => Promise<string>
}) {
  const args = (input.text.match(argsRegex) ?? []).map((arg) => arg.replace(quoteTrimRegex, ""))
  const placeholders = input.template.match(placeholderRegex) ?? []
  const last = placeholders.reduce((max, item) => Math.max(max, Number(item.slice(1))), 0)
  const withArgs = input.template.replaceAll(placeholderRegex, (_, index) => {
    const position = Number(index)
    const argIndex = position - 1
    if (argIndex >= args.length) return ""
    if (position === last) return args.slice(argIndex).join(" ")
    return args[argIndex]
  })
  const usesArgumentsPlaceholder = input.template.includes("$ARGUMENTS")
  let text = withArgs.replaceAll("$ARGUMENTS", input.text)
  if (placeholders.length === 0 && !usesArgumentsPlaceholder && input.text.trim()) {
    text = text + "\n\n" + input.text
  }
  const commands = [...text.matchAll(shellRegex)].map((match) => match[1])
  if (commands.length === 0) return text
  const outputs = yield* Effect.forEach(commands, (command) => Effect.promise(() => input.run(command)), {
    concurrency: 1,
  })
  let index = 0
  return text.replace(shellRegex, () => outputs[index++])
})

export type Data = {
  commands: Map<string, Types.DeepMutable<Info>>
}

export type Draft = {
  list: () => readonly Info[]
  get: (name: string) => Info | undefined
  update: (name: string, update: (command: Types.DeepMutable<Info>) => void) => void
  remove: (name: string) => void
}

export interface Interface extends State.Transformable<Draft> {
  readonly get: (name: string) => Effect.Effect<Info | undefined>
  readonly list: () => Effect.Effect<Info[]>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/v2/Command") {}

const layer = Layer.effect(
  Service,
  Effect.sync(() => {
    const state = State.create<Data, Draft>({
      initial: () => ({ commands: new Map() }),
      draft: (draft) => ({
        list: () => Array.from(draft.commands.values()) as Info[],
        get: (name) => draft.commands.get(name),
        update: (name, update) => {
          const current = draft.commands.get(name) ?? ({ name, template: "" } as Types.DeepMutable<Info>)
          if (!draft.commands.has(name)) draft.commands.set(name, current)
          update(current)
          current.name = name
        },
        remove: (name) => {
          draft.commands.delete(name)
        },
      }),
    })

    return Service.of({
      reload: state.reload,
      transform: state.transform,
      get: Effect.fn("CommandV2.get")(function* (name) {
        return state.get().commands.get(name)
      }),
      list: Effect.fn("CommandV2.list")(function* () {
        return Array.from(state.get().commands.values())
      }),
    })
  }),
)

export const locationLayer = layer

export const node = makeLocationNode({ service: Service, layer, deps: [] })
