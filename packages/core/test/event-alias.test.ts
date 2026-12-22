import { describe, expect } from "bun:test"
import { DateTime, Effect } from "effect"
import { Database } from "@coderrupee/core/database/database"
import { EventV2, setOpenCodeEventAliases } from "@coderrupee/core/event"
import { AppNodeBuilder } from "@coderrupee/core/effect/app-node-builder"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { SessionID } from "@coderrupee/schema/session-id"
import { SessionMessage } from "@coderrupee/schema/session-message"
import { SessionEvent } from "@coderrupee/schema/session-event"
import { testEffect } from "./lib/effect"

const it = testEffect(AppNodeBuilder.build(LayerNode.group([Database.node, EventV2.node])))

describe("OpenCode session event aliases", () => {
  it.effect("dual-emits session.* aliases by default and allows opt-out", () =>
    Effect.gen(function* () {
      const events = yield* EventV2.Service
      const collected: Array<{ type: string; data: unknown }> = []
      const unsubscribe = yield* events.listen((event) =>
        Effect.sync(() => {
          collected.push({ type: event.type, data: event.data })
        }),
      )
      yield* Effect.addFinalizer(() => unsubscribe)
      yield* Effect.addFinalizer(() => Effect.sync(() => setOpenCodeEventAliases(undefined)))
      const input = {
        sessionID: SessionID.create(),
        timestamp: yield* DateTime.now,
        messageID: SessionMessage.ID.create(),
        agent: "build",
      }

      setOpenCodeEventAliases(false)
      yield* events.publish(SessionEvent.AgentSwitched, input)
      expect(collected.map((event) => event.type)).toEqual(["session.next.agent.switched"])

      collected.length = 0
      setOpenCodeEventAliases(true)
      yield* events.publish(SessionEvent.AgentSwitched, input)
      expect(collected.map((event) => event.type)).toEqual(["session.next.agent.switched", "session.agent.selected"])
      expect(collected[1]?.data).toMatchObject({ agent: "build", sessionID: input.sessionID })

      collected.length = 0
      setOpenCodeEventAliases(undefined)
      yield* events.publish(SessionEvent.AgentSwitched, input)
      expect(collected.map((event) => event.type)).toEqual(["session.next.agent.switched", "session.agent.selected"])
    }),
  )
})
