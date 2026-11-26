import { LayerNode } from "@coderrupee/core/effect/layer-node"
import path from "path"
import { InstanceState } from "@/effect/instance-state"
import { EffectBridge } from "@/effect/bridge"
import type { InstanceContext } from "@/project/instance-context"
import { Effect, Layer, Context, Schema } from "effect"
import { Config } from "@/config/config"
import { MCP } from "../mcp"
import { Skill } from "../skill"
import PROMPT_INITIALIZE from "./template/initialize.txt"
import PROMPT_REVIEW from "./template/review.txt"
import PROMPT_ASK from "./template/ask.txt"
import PROMPT_SCHEDULE from "./template/schedule.txt"
import PROMPT_GRAPHIFY from "./template/graphify.txt"
import PROMPT_TESTS from "./template/tests.txt"
import PROMPT_VOICE from "./template/voice.txt"
import PROMPT_SECOND_OPINION from "./template/second-opinion.txt"
import PROMPT_UPDATE_DOCS from "./template/update-docs.txt"
import { LegacyEvent } from "@coderrupee/schema/legacy-event"

type State = {
  commands: Record<string, Info>
}

export const Event = {
  Executed: LegacyEvent.CommandExecuted,
}

export const Info = Schema.Struct({
  name: Schema.String,
  description: Schema.optional(Schema.String),
  agent: Schema.optional(Schema.String),
  model: Schema.optional(Schema.String),
  source: Schema.optional(Schema.Literals(["command", "mcp", "skill"])),
  // Some command templates are lazy promises from MCP prompt resolution.
  template: Schema.Unknown,
  subtask: Schema.optional(Schema.Boolean),
  hints: Schema.Array(Schema.String),
}).annotate({ identifier: "Command" })

export type Info = Omit<Schema.Schema.Type<typeof Info>, "template"> & { template: Promise<string> | string }

export function hints(template: string) {
  const result: string[] = []
  const numbered = template.match(/\$\d+/g)
  if (numbered) {
    for (const match of [...new Set(numbered)].sort()) result.push(match)
  }
  if (template.includes("$ARGUMENTS")) result.push("$ARGUMENTS")
  return result
}

export const Default = {
  INIT: "init",
  REVIEW: "review",
  ASK: "ask",
  SCHEDULE: "schedule",
  TESTS: "tests",
  GOAL: "goal",
  GRAPHIFY: "graphify",
  VOICE: "voice",
  SECOND_OPINION: "second-opinion",
  UPDATE_DOCS: "update-docs",
} as const

export interface Interface {
  readonly get: (name: string) => Effect.Effect<Info | undefined>
  readonly list: () => Effect.Effect<Info[]>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/Command") {}

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const config = yield* Config.Service
    const mcp = yield* MCP.Service
    const skill = yield* Skill.Service

    const init = Effect.fn("Command.state")(function* (ctx: InstanceContext) {
      const cfg = yield* config.get()
      const bridge = yield* EffectBridge.make()
      const commands: Record<string, Info> = {}

      commands[Default.INIT] = {
        name: Default.INIT,
        description: "guided AGENTS.md setup",
        source: "command",
        get template() {
          return PROMPT_INITIALIZE.replace("${path}", ctx.worktree)
        },
        hints: hints(PROMPT_INITIALIZE),
      }
      commands[Default.REVIEW] = {
        name: Default.REVIEW,
        description: "review changes [commit|branch|pr], defaults to uncommitted",
        source: "command",
        get template() {
          return PROMPT_REVIEW.replace("${path}", ctx.worktree)
        },
        subtask: true,
        hints: hints(PROMPT_REVIEW),
      }
      commands[Default.ASK] = {
        name: Default.ASK,
        description: "answer a question about this repo with file:line citations",
        source: "command",
        template: PROMPT_ASK,
        subtask: true,
        hints: hints(PROMPT_ASK),
      }
      commands[Default.SCHEDULE] = {
        name: Default.SCHEDULE,
        description: "manage scheduled prompts [create|list|pause|resume|delete]",
        source: "command",
        template: PROMPT_SCHEDULE,
        hints: hints(PROMPT_SCHEDULE),
      }
      commands[Default.GRAPHIFY] = {
        name: Default.GRAPHIFY,
        description: "build or query this project's knowledge graph",
        source: "command",
        get template() {
          return PROMPT_GRAPHIFY.replaceAll("${path}", ctx.worktree)
        },
        hints: hints(PROMPT_GRAPHIFY),
      }
      commands[Default.TESTS] = {
        name: Default.TESTS,
        description: "write tests for files below the coverage threshold [paths...]",
        source: "command",
        template: PROMPT_TESTS,
        subtask: true,
        hints: hints(PROMPT_TESTS),
      }
      commands[Default.VOICE] = {
        name: Default.VOICE,
        description: "dictate into the prompt from an audio file [file]",
        source: "command",
        template: PROMPT_VOICE,
        subtask: false,
        hints: hints(PROMPT_VOICE),
      }
      // Second opinion answers on the configured small model when set, so it comes from a different
      // model than the default; without small_model it is the same model with the critical prompt.
      commands[Default.SECOND_OPINION] = {
        name: Default.SECOND_OPINION,
        description: "answer a question with a second, critical opinion from another model",
        source: "command",
        model: cfg.small_model,
        template: PROMPT_SECOND_OPINION,
        subtask: true,
        hints: hints(PROMPT_SECOND_OPINION),
      }
      // Runs on the built-in documenter agent, which can edit only docs files.
      commands[Default.UPDATE_DOCS] = {
        name: Default.UPDATE_DOCS,
        description: "update README/docs to match the code since the last release, then open a PR",
        source: "command",
        agent: "documenter",
        template: PROMPT_UPDATE_DOCS,
        subtask: true,
        hints: hints(PROMPT_UPDATE_DOCS),
      }
      // Handled as a special case in SessionPrompt.command; registered so clients can list and dispatch it.
      commands[Default.GOAL] = {
        name: Default.GOAL,
        description: "keep working until an objective is met [pause|resume|clear]",
        source: "command",
        template: "",
        hints: [],
      }

      for (const [name, command] of Object.entries(cfg.command ?? {})) {
        commands[name] = {
          name,
          agent: command.agent,
          model: command.model,
          description: command.description,
          source: "command",
          get template() {
            return command.template
          },
          subtask: command.subtask,
          hints: hints(command.template),
        }
      }

      for (const [name, prompt] of Object.entries(yield* mcp.prompts())) {
        commands[name] = {
          name,
          source: "mcp",
          description: prompt.description,
          get template() {
            return bridge.promise(
              mcp
                .getPrompt(
                  prompt.client,
                  prompt.name,
                  prompt.arguments
                    ? Object.fromEntries(prompt.arguments.map((argument, i) => [argument.name, `$${i + 1}`]))
                    : {},
                )
                .pipe(
                  Effect.map(
                    (template) =>
                      template?.messages
                        .map((message) => (message.content.type === "text" ? message.content.text : ""))
                        .join("\n") || "",
                  ),
                ),
            )
          },
          hints: prompt.arguments?.map((_, i) => `$${i + 1}`) ?? [],
        }
      }

      for (const item of yield* skill.all()) {
        if (commands[item.name]) continue
        const dir = item.location === "<built-in>" ? undefined : path.dirname(item.location)
        commands[item.name] = {
          name: item.name,
          description: item.description,
          source: "skill",
          get template() {
            if (!dir) return item.content
            return [
              item.content,
              "",
              `Base directory for this skill: ${dir}`,
              "Relative paths in this skill (e.g., scripts/, references/) are relative to this base directory.",
            ].join("\n")
          },
          hints: [],
        }
      }

      return {
        commands,
      }
    })

    const state = yield* InstanceState.make<State>((ctx) => init(ctx))

    const get = Effect.fn("Command.get")(function* (name: string) {
      const s = yield* InstanceState.get(state)
      return s.commands[name]
    })

    const list = Effect.fn("Command.list")(function* () {
      const s = yield* InstanceState.get(state)
      return Object.values(s.commands)
    })

    return Service.of({ get, list })
  }),
)

export const node = LayerNode.make({ service: Service, layer: layer, deps: [Config.node, MCP.node, Skill.node] })

export * as Command from "."
