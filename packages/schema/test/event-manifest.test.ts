import { describe, expect, test } from "bun:test"
import { Schema } from "effect"
import { FileSystem, Integration, Permission, Project, Reference, Session, Workspace } from "../src"
import { SessionDurable } from "../src/durable-event-manifest"
import { EventManifest } from "../src/event-manifest"
import { IdeEvent } from "../src/ide-event"
import { SessionEvent } from "../src/session-event"
import { SessionID } from "../src/session-id"
import { SessionMessage } from "../src/session-message"
import { SessionTodo } from "../src/session-todo"
import { SessionV1 } from "../src/session-v1"
import { WorkspaceEvent } from "../src/workspace-event"

describe("public event manifest", () => {
  test("owns the complete public event surface", () => {
    expect(EventManifest.ServerDefinitions.length).toBe(161)
    expect(EventManifest.Definitions.length).toBe(185)
    expect(SessionV1.Event.Definitions).toEqual([
      SessionV1.Event.Created,
      SessionV1.Event.Updated,
      SessionV1.Event.Deleted,
      SessionV1.Event.MessageUpdated,
      SessionV1.Event.MessageRemoved,
      SessionV1.Event.PartUpdated,
      SessionV1.Event.PartRemoved,
      SessionV1.Event.PartDelta,
      SessionV1.Event.Diff,
      SessionV1.Event.Error,
    ])
    expect(EventManifest.Latest.size).toBe(185)
    expect(EventManifest.Durable.size).toBe(57)
    expect(EventManifest.Durable.has("session.tool.durable.49")).toBe(true)
    expect(EventManifest.Latest.get("session.next.step.streamed")).toBe(SessionEvent.Step.Streamed)
    expect(EventManifest.Durable.get("session.next.step.streamed.1")).toBe(SessionEvent.Step.Streamed)
    expect(EventManifest.Latest.has("session.agent.selected")).toBe(true)
    expect(EventManifest.Latest.has("env_secret.updated")).toBe(false)
  })

  test("includes SessionExtraEvent durable events in the canonical session.log manifest", () => {
    for (const type of [
      "session.tool.durable",
      "session.instructions.updated",
      "session.skill.activated",
      "session.retry.scheduled",
    ]) {
      expect([...SessionDurable.definitions.values()].some((definition) => definition.type === type)).toBe(true)
    }
    const decode = Schema.decodeUnknownSync(SessionDurable.schema)
    const sessionID = SessionID.create()
    const messageID = SessionMessage.ID.create()
    expect(
      decode({
        id: "evt_1",
        created: 1,
        type: "session.tool.durable",
        data: { sessionID, assistantMessageID: messageID, id: "call_1", data: {} },
      }).type,
    ).toBe("session.tool.durable")
    expect(
      decode({
        id: "evt_2",
        created: 2,
        type: "session.instructions.updated",
        data: { sessionID, delta: {} },
      }).type,
    ).toBe("session.instructions.updated")
  })

  test("uses canonical definitions for current public events", () => {
    expect(Session.Event).toBe(SessionEvent)
    expect(Session.Event.Definitions).toBe(SessionEvent.Definitions)
    expect(Workspace.Event).toBe(WorkspaceEvent)
    expect(Workspace.Event.Definitions).toBe(WorkspaceEvent.Definitions)
    expect(EventManifest.Latest.get("session.next.step.ended")).toBe(SessionEvent.Step.Ended)
    expect(EventManifest.Latest.get("session.usage.updated")).toBe(SessionEvent.Usage.Updated)
    expect(EventManifest.Latest.get("session.usage.recorded")).toBe(SessionEvent.Usage.Recorded)
    expect(EventManifest.Latest.get("session.execution.started")).toBe(SessionEvent.Execution.Started)
    expect(EventManifest.Latest.get("session.execution.succeeded")).toBe(SessionEvent.Execution.Succeeded)
    expect(EventManifest.Latest.get("session.execution.failed")).toBe(SessionEvent.Execution.Failed)
    expect(EventManifest.Latest.get("session.execution.interrupted")).toBe(SessionEvent.Execution.Interrupted)
    expect(EventManifest.Latest.has("filesystem.changed")).toBe(true)
    expect(EventManifest.Latest.has("plugin.updated")).toBe(true)
    expect(EventManifest.Latest.has("mcp.status.changed")).toBe(true)
    expect(EventManifest.Latest.has("mcp.resources.changed")).toBe(true)
    expect(EventManifest.Latest.has("experimental.mcp.event")).toBe(true)
    expect(EventManifest.Latest.has("location.shutdown")).toBe(true)
    expect(EventManifest.Latest.has("model.updated")).toBe(true)
    expect(EventManifest.Latest.has("provider.updated")).toBe(true)
    expect(EventManifest.Latest.has("agent.updated")).toBe(true)
    expect(EventManifest.Latest.has("command.updated")).toBe(true)
    expect(EventManifest.Latest.has("skill.updated")).toBe(true)
    expect(EventManifest.Latest.get("todo.updated")).toBe(SessionTodo.Event.Updated)
    expect(EventManifest.Latest.get("project.updated")).toBe(Project.Event.Updated)
    expect(Project.Event.Definitions).toEqual([Project.Event.Updated])
    expect(FileSystem.Event.Definitions).toEqual([FileSystem.Event.Edited, FileSystem.Event.Changed])
    expect(Integration.Event.Definitions).toEqual([Integration.Event.Updated, Integration.Event.ConnectionUpdated])
    expect(Permission.Event.Definitions).toEqual([Permission.Event.Asked, Permission.Event.Replied])
    expect(Reference.Event.Definitions).toEqual([Reference.Event.Updated])
    expect(EventManifest.Latest.has("ide.installed")).toBe(false)
    expect(IdeEvent.Definitions).toEqual([IdeEvent.Installed])
    expect(EventManifest.Definitions.slice(62, 65)).toEqual([
      SessionV1.Event.PartDelta,
      SessionV1.Event.Diff,
      SessionV1.Event.Error,
    ])
    expect(EventManifest.Durable.has("session.next.step.ended.1")).toBe(false)
    expect(EventManifest.Durable.get("session.next.step.ended.2")).toBe(SessionEvent.Step.Ended)
  })
})
