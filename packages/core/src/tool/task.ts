export * as TaskTool from "./task"

import { ToolFailure } from "@coderrupee/llm"
import { Cause, Effect, Schema } from "effect"
import { AgentV2 } from "../agent"
import { Location } from "../location"
import { ModelV2 } from "../model"
import { SessionSchema } from "../session/schema"
import { SessionMessage } from "../session/message"
import { Prompt } from "../session/prompt"
import { Tool } from "./tool"

export const name = "task"

const BASE_DESCRIPTION = [
  "Delegate focused work to a specialized child agent, which runs in its own session.",
  "A foreground call waits for the child's reply and returns it. A background call returns immediately and sends the result to this session when the child finishes.",
  "Use it for work that is independent of what you do next: exploring a codebase, running a long search, or a task with its own context.",
  "`subagent_type` is one of this project's subagent agents; an unknown one reports the agents it accepts.",
].join("\n")

export const Input = Schema.Struct({
  description: Schema.String.annotate({ description: "A short (3-5 words) description of the task" }),
  prompt: Schema.String.annotate({ description: "The task for the agent to perform" }),
  subagent_type: Schema.String.annotate({ description: "The agent to run the task" }),
  background: Schema.Boolean.pipe(Schema.optional).annotate({
    description: "Return immediately and send the result to this session when the task finishes",
  }),
})
export type Input = typeof Input.Type

export const Output = Schema.Struct({
  sessionID: SessionSchema.ID,
  status: Schema.Literals(["running", "completed"]),
  output: Schema.String.pipe(Schema.optional),
})
export type Output = typeof Output.Type

/**
 * The Session calls the tool needs. Structural, so the session service satisfies it without this module importing the
 * session service: that import would close a module cycle through the Location service graph.
 */
export interface Sessions {
  readonly get: (sessionID: SessionSchema.ID) => Effect.Effect<
    { readonly id: SessionSchema.ID; readonly location: Location.Ref; readonly model?: ModelV2.Ref },
    unknown
  >
  readonly create: (input: {
    readonly parentID?: SessionSchema.ID
    readonly title?: string
    readonly location: Location.Ref
    readonly agent?: AgentV2.ID
    readonly model?: ModelV2.Ref
  }) => Effect.Effect<{ readonly id: SessionSchema.ID }, unknown>
  readonly prompt: (input: {
    readonly sessionID: SessionSchema.ID
    readonly prompt: Prompt
    readonly delivery?: "steer" | "queue"
    readonly resume?: boolean
  }) => Effect.Effect<unknown, unknown>
  readonly resume: (sessionID: SessionSchema.ID) => Effect.Effect<void, unknown>
  readonly messages: (input: {
    readonly sessionID: SessionSchema.ID
    readonly order?: "asc" | "desc"
    readonly limit?: number
  }) => Effect.Effect<readonly SessionMessage.Message[], unknown>
  readonly interrupt: (sessionID: SessionSchema.ID) => Effect.Effect<void>
}

const replyText = (message: SessionMessage.Message) =>
  message.type !== "assistant"
    ? ""
    : message.content
        .filter((part): part is SessionMessage.AssistantText => part.type === "text")
        .map((part) => part.text)
        .join("\n")

/**
 * Builds the task tool: a child Session per call, a foreground wait for its reply, or a detached background run that
 * steers the parent with the result. Agents are resolved per call, because they belong to the Session's Location.
 */
export const make = (
  sessions: Sessions,
  resolveAgent: (id: AgentV2.ID, location: Location.Ref) => Effect.Effect<AgentV2.Info | undefined>,
  listAgents: (location: Location.Ref) => Effect.Effect<readonly AgentV2.Info[]>,
  resolveModel?: (input: {
    readonly agent: AgentV2.ID
    readonly background: boolean
    readonly location: Location.Ref
  }) => Effect.Effect<ModelV2.Ref | undefined, unknown>,
) =>
  Tool.make({
    permission: "task",
    description: BASE_DESCRIPTION,
    input: Input,
    output: Output,
    toModelOutput: ({ output }) => [
      {
        type: "text",
        text:
          output.status === "running"
            ? `<task id="${output.sessionID}" state="running">\nThe task runs in the background. Its result arrives in this session when it finishes.\n</task>`
            : `<task id="${output.sessionID}" state="completed">\n<task_result>\n${output.output ?? ""}\n</task_result>\n</task>`,
      },
    ],
    execute: (input, context) =>
      Effect.gen(function* () {
        const parent = yield* sessions.get(context.sessionID)
        const agent = yield* resolveAgent(AgentV2.ID.make(input.subagent_type), parent.location)
        if (!agent || agent.mode === "primary" || agent.hidden) {
          const available = yield* listAgents(parent.location)

          return yield* new ToolFailure({
            message: `Unknown subagent "${input.subagent_type}". Available: ${available.map((item) => item.id).join(", ") || "(none)"}`,
          })
        }

        const override = resolveModel
          ? yield* resolveModel({
              agent: agent.id,
              background: input.background === true,
              location: parent.location,
            })
          : undefined
        const child = yield* sessions.create({
          parentID: parent.id,
          title: input.description,
          location: parent.location,
          agent: agent.id,
          model: override ?? agent.model ?? parent.model,
        })

        // The child's reply is its last completed assistant message, read once its drain ends.
        const run = Effect.gen(function* () {
          yield* sessions.prompt({
            sessionID: child.id,
            prompt: Prompt.make({ text: input.prompt }),
            delivery: "steer",
            resume: false,
          })
          yield* sessions.resume(child.id)
          const messages = yield* sessions.messages({ sessionID: child.id, order: "desc", limit: 20 })
          const reply = messages.find(
            (message): message is SessionMessage.Assistant =>
              message.type === "assistant" && message.time.completed !== undefined,
          )
          return reply ? replyText(reply) : ""
        })

        if (input.background !== true) {
          const output = yield* run.pipe(Effect.onInterrupt(() => sessions.interrupt(child.id)))
          return { sessionID: child.id, status: "completed" as const, output }
        }

        yield* run.pipe(
          Effect.matchCauseEffect({
            onSuccess: (output) => notify("completed", output),
            onFailure: (cause) =>
              Cause.hasInterruptsOnly(cause) ? Effect.void : notify("error", String(Cause.squash(cause))),
          }),
          Effect.ignore,
          Effect.forkDetach,
        )
        return { sessionID: child.id, status: "running" as const }

        function notify(state: "completed" | "error", output: string) {
          const tag = state === "completed" ? "task_result" : "task_error"
          return sessions.prompt({
            sessionID: parent.id,
            prompt: Prompt.make({
              text: `<task id="${child.id}" state="${state}">\n<summary>Background task ${state}: ${input.description}</summary>\n<${tag}>\n${output}\n</${tag}>\n</task>`,
            }),
            delivery: "steer",
          })
        }
      }).pipe(
        Effect.mapError((error) =>
          error instanceof ToolFailure
            ? error
            : new ToolFailure({ message: `Unable to run task: ${String(error)}`, error }),
        ),
      ),
  })
