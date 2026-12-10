import { describe, expect } from "bun:test"
import { Effect } from "effect"
import { AgentV2 } from "@coderrupee/core/agent"
import { AppNodeBuilder } from "@coderrupee/core/effect/app-node-builder"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { Location } from "@coderrupee/core/location"
import { AbsolutePath } from "@coderrupee/core/schema"
import { SessionV2 } from "@coderrupee/core/session"
import { SessionMessage } from "@coderrupee/core/session/message"
import { ToolRegistry } from "@coderrupee/core/tool/registry"
import { TaskTool } from "@coderrupee/core/tool/task"
import { Tools } from "@coderrupee/core/tool/tools"
import { ToolOutputStore } from "@coderrupee/core/tool-output-store"
import { testEffect } from "./lib/effect"
import { executeTool, toolDefinitions, toolIdentity } from "./lib/tool"

const it = testEffect(
  AppNodeBuilder.build(LayerNode.group([ToolRegistry.node, ToolRegistry.toolsNode]), [
    [ToolOutputStore.node, ToolOutputStore.nodeWithoutConfig],
  ]),
)

const parentID = SessionV2.ID.make("ses_task_parent")
const childID = SessionV2.ID.make("ses_task_child")
const location = Location.Ref.make({ directory: AbsolutePath.make("/project") })
const explore = { ...AgentV2.Info.empty(AgentV2.ID.make("explore")), mode: "subagent" as const }
const build = { ...AgentV2.Info.empty(AgentV2.ID.make("build")), mode: "primary" as const }
const agents = [build, explore]

const reply = (text: string) =>
  ({
    type: "assistant",
    id: SessionMessage.ID.make("msg_task_reply"),
    agent: "explore",
    model: { id: "test", providerID: "test", variant: "default" },
    content: [{ type: "text", id: "part_task_reply", text }],
    time: { created: 1, completed: 2 },
    // SAFETY: the tool reads only `type`, `time.completed` and text parts from a message the session service returned.
  }) as unknown as SessionMessage.Assistant

type Created = Parameters<TaskTool.Sessions["create"]>[0]

const stub = (input: { created: Created[]; output: string }) => {
  const sessions: TaskTool.Sessions = {
    get: () => Effect.succeed({ id: parentID, location }),
    create: (createInput) =>
      Effect.sync(() => {
        input.created.push(createInput)

        return { id: childID }
      }),
    prompt: () => Effect.void,
    resume: () => Effect.void,
    messages: () => Effect.succeed([reply(input.output)]),
    interrupt: () => Effect.void,
  }

  return TaskTool.make(
    sessions,
    (id) => Effect.succeed(agents.find((agent) => agent.id === id)),
    () => Effect.succeed(agents),
  )
}

const register = (tool: ReturnType<typeof stub>) =>
  Effect.gen(function* () {
    const tools = yield* Tools.Service
    yield* tools.register({ task: tool })
  })

describe("TaskTool", () => {
  it.effect("runs a subagent in a child session and returns its reply", () =>
    Effect.gen(function* () {
      const created: Created[] = []
      yield* register(stub({ created, output: "found it" }))
      const registry = yield* ToolRegistry.Service

      expect((yield* toolDefinitions(registry)).map((definition) => definition.name)).toEqual(["task"])
      expect(
        yield* executeTool(registry, {
          sessionID: parentID,
          ...toolIdentity,
          call: {
            type: "tool-call",
            id: "call-task",
            name: "task",
            input: { description: "swarm check", prompt: "read the files", subagent_type: "explore" },
          },
        }),
      ).toEqual({
        type: "text",
        value: `<task id="${childID}" state="completed">\n<task_result>\nfound it\n</task_result>\n</task>`,
      })
      expect(created).toMatchObject([{ parentID, location, agent: AgentV2.ID.make("explore") }])
    }),
  )

  it.effect("rejects an agent that is not a subagent and creates no session", () =>
    Effect.gen(function* () {
      const created: Created[] = []
      yield* register(stub({ created, output: "unused" }))
      const registry = yield* ToolRegistry.Service

      expect(
        yield* executeTool(registry, {
          sessionID: parentID,
          ...toolIdentity,
          call: {
            type: "tool-call",
            id: "call-task-unknown",
            name: "task",
            input: { description: "swarm check", prompt: "read the files", subagent_type: "build" },
          },
        }),
      ).toEqual({ type: "error", value: 'Unknown subagent "build". Available: build, explore' })
      expect(created).toEqual([])
    }),
  )

  it.effect("returns the child session at once for a background task", () =>
    Effect.gen(function* () {
      const created: Created[] = []
      yield* register(stub({ created, output: "later" }))
      const registry = yield* ToolRegistry.Service

      expect(
        yield* executeTool(registry, {
          sessionID: parentID,
          ...toolIdentity,
          call: {
            type: "tool-call",
            id: "call-task-background",
            name: "task",
            input: { description: "swarm check", prompt: "read the files", subagent_type: "explore", background: true },
          },
        }),
      ).toEqual({ type: "text", value: `<task id="${childID}" state="running">` + "\nThe task runs in the background. Its result arrives in this session when it finishes.\n</task>" })
    }),
  )
})
