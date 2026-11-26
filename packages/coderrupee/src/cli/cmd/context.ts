import { Effect } from "effect"
import { UI } from "../ui"
import { effectCmd, fail } from "../effect-cmd"
import { Session } from "@/session/session"
import { Agent } from "@/agent/agent"
import { Provider } from "@/provider/provider"
import { SystemPrompt } from "@/session/system"
import { Instruction } from "@/session/instruction"
import { ToolRegistry } from "@/tool/registry"
import { SessionCompaction } from "@/session/compaction"
import { ContextReport } from "@/session/context-report"
import { SessionID } from "@/session/schema"
import { NotFoundError } from "@/storage/storage"
import type { SessionV1 } from "@coderrupee/core/v1/session"

/** The text a part contributes to the model's context; compacted tool outputs were already replaced. */
function partText(part: SessionV1.Part) {
  if (part.type === "text" || part.type === "reasoning") return part.text
  if (part.type === "subtask") return part.prompt
  if (part.type === "agent") return part.source?.value ?? part.name
  if (part.type === "file") return part.source?.type === "file" ? part.source.path : part.url
  if (part.type !== "tool") return ""
  const state = part.state
  const input = JSON.stringify(state.input ?? {})
  if (state.status === "completed") return input + state.output
  if (state.status === "error") return input + state.error
  if (state.status === "pending") return input + state.raw
  return input
}

export const ContextCommand = effectCmd({
  command: "context <session>",
  describe: "show what is in a session's context: estimated tokens per system prompt section, tool definition and message",
  builder: (yargs) =>
    yargs
      .positional("session", { type: "string", demandOption: true })
      .option("prune", {
        type: "boolean",
        default: false,
        describe: "prune old tool outputs before reporting, regardless of the compaction.prune setting",
      }),
  handler: Effect.fn("Cli.context")(function* (args) {
    const sessions = yield* Session.Service
    const agents = yield* Agent.Service
    const provider = yield* Provider.Service
    const sys = yield* SystemPrompt.Service
    const instruction = yield* Instruction.Service
    const registry = yield* ToolRegistry.Service
    const compaction = yield* SessionCompaction.Service

    const session = yield* sessions.get(SessionID.make(args.session)).pipe(
      Effect.catchIf(NotFoundError.isInstance, () => fail(`Session not found: ${args.session}`)),
    )
    if (!session) return yield* fail(`Session not found: ${args.session}`)

    if (args.prune) {
      yield* compaction.prune({ sessionID: session.id, force: true })
      UI.println("Pruned old tool outputs.")
    }

    const agent = (session.agent ? yield* agents.get(session.agent) : yield* agents.defaultInfo()) ?? (yield* agents.defaultInfo())
    if (!agent) return yield* fail("Agent not found")

    const modelRef = session.model
      ? { providerID: session.model.providerID, modelID: session.model.id }
      : yield* provider.defaultModel().pipe(Effect.orDie)
    const model = yield* provider.getModel(modelRef.providerID, modelRef.modelID).pipe(Effect.orDie)

    const [env, instructions, mcpInstructions, skills] = yield* Effect.all([
      sys.environment(model),
      instruction.system().pipe(Effect.orDie),
      sys.mcp(agent, session.permission),
      sys.skills(agent),
    ])
    const sections: ContextReport.Section[] = [
      { name: "base prompt", text: SystemPrompt.provider(model).join("\n") },
      { name: "environment", text: env.join("\n\n") },
      { name: "instructions", text: instructions.join("\n\n") },
      ...(mcpInstructions ? [{ name: "mcp instructions", text: mcpInstructions }] : []),
      ...(skills ? [{ name: "skills", text: skills }] : []),
    ]

    const defs = yield* registry.tools({
      providerID: model.providerID,
      modelID: model.id,
      agent,
      permission: session.permission,
    })
    const tools: ContextReport.ToolDef[] = defs.map((def) => ({
      name: def.id,
      description: def.description,
      schemaText: JSON.stringify(def.jsonSchema ?? {}),
    }))

    const history = yield* sessions.messages({ sessionID: session.id }).pipe(Effect.orDie)
    const messages: ContextReport.Message[] = history.map((message) => ({
      id: message.info.id,
      role: message.info.role,
      parts: message.parts.map((part) => ({ type: part.type, text: partText(part) })),
    }))

    UI.println(ContextReport.render(ContextReport.build(sections, tools, messages)))
  }),
})
