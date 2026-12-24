import { describe, expect, test } from "bun:test"
import { DateTime, Effect } from "effect"
import { Database } from "@coderrupee/core/database/database"
import { EventV2, openCodeEventAliasesEnabled, setOpenCodeEventAliases } from "@coderrupee/core/event"
import { AppNodeBuilder } from "@coderrupee/core/effect/app-node-builder"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { SessionID } from "@coderrupee/schema/session-id"
import { SessionMessage } from "@coderrupee/schema/session-message"
import { SessionEvent } from "@coderrupee/schema/session-event"
import { testEffect } from "./lib/effect"

const it = testEffect(AppNodeBuilder.build(LayerNode.group([Database.node, EventV2.node])))

test("CODERRUPEE_EVENT_ALIASES takes precedence over legacy env var", () => {
  const previous = {
    preferred: process.env.CODERRUPEE_EVENT_ALIASES,
    legacy: process.env.CODERRUPEE_OPENCODE_EVENT_ALIASES,
  }
  try {
    process.env.CODERRUPEE_EVENT_ALIASES = "0"
    process.env.CODERRUPEE_OPENCODE_EVENT_ALIASES = "1"
    expect(openCodeEventAliasesEnabled()).toBe(false)
    delete process.env.CODERRUPEE_EVENT_ALIASES
    expect(openCodeEventAliasesEnabled()).toBe(true)
    process.env.CODERRUPEE_OPENCODE_EVENT_ALIASES = "0"
    expect(openCodeEventAliasesEnabled()).toBe(false)
  } finally {
    if (previous.preferred === undefined) delete process.env.CODERRUPEE_EVENT_ALIASES
    else process.env.CODERRUPEE_EVENT_ALIASES = previous.preferred
    if (previous.legacy === undefined) delete process.env.CODERRUPEE_OPENCODE_EVENT_ALIASES
    else process.env.CODERRUPEE_OPENCODE_EVENT_ALIASES = previous.legacy
    setOpenCodeEventAliases(undefined)
  }
})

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
