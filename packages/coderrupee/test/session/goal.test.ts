import { Database } from "@coderrupee/core/database/database"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { SessionProjector } from "@coderrupee/core/session/projector"
import { SessionV1 } from "@coderrupee/core/v1/session"
import { EventV2Bridge } from "@/event-v2-bridge"
import { RuntimeFlags } from "@/effect/runtime-flags"
import { CrossSpawnSpawner } from "@coderrupee/core/cross-spawn-spawner"
import { Provider } from "@/provider/provider"
import { ProviderV2 } from "@coderrupee/core/provider"
import { ModelV2 } from "@coderrupee/core/model"
import { Session } from "@/session/session"
import { GoalTable } from "@coderrupee/core/session/sql"
import { InvalidRequestReason, LLMError, LLMEvent } from "@coderrupee/llm"
import { eq } from "drizzle-orm"
import { expect, test } from "bun:test"
import { Effect, Layer, Stream } from "effect"
import type { Agent } from "../../src/agent/agent"
import { Goal } from "../../src/session/goal"
import { LLM } from "../../src/session/llm"
import { MessageID, PartID, SessionID } from "../../src/session/schema"
import { SessionStatus } from "../../src/session/status"
import { SessionSummary } from "../../src/session/summary"
import { provideTmpdirInstance } from "../fixture/fixture"
import { testEffect } from "../lib/effect"

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

const verdict = (overrides: Record<string, unknown>) => JSON.stringify({ verdict: "continue", reason: "r", ...overrides })

test("parseVerdict reads a bare JSON object", () => {
  expect(Goal.parseVerdict(verdict({ verdict: "done", reason: "shipped" }))).toEqual({
    verdict: "done",
    reason: "shipped",
  })
})

test("parseVerdict reads fenced and prose-wrapped JSON", () => {
  const json = verdict({ next_step: "run tests" })
  expect(Goal.parseVerdict("```json\n" + json + "\n```")).toMatchObject({ verdict: "continue", next_step: "run tests" })
  expect(Goal.parseVerdict(`The goal looks on track. ${json} I will keep going.`)).toMatchObject({ verdict: "continue" })
})

test("parseVerdict rejects garbage and incomplete verdicts", () => {
  expect(Goal.parseVerdict("no json here")).toBeUndefined()
  expect(Goal.parseVerdict("{")).toBeUndefined()
  expect(Goal.parseVerdict(verdict({ verdict: "maybe" }))).toBeUndefined()
  expect(Goal.parseVerdict('{"verdict":"continue"}')).toBeUndefined()
})

test("unquote strips paired quotes like upstream", () => {
  expect(Goal.unquote('"Ship the release"')).toBe("Ship the release")
  expect(Goal.unquote("'Ship the release'")).toBe("Ship the release")
  expect(Goal.unquote("“Ship the release”")).toBe("Ship the release")
  expect(Goal.unquote("‘Ship the release’")).toBe("Ship the release")
  expect(Goal.unquote('\'a "quoted" objective\'')).toBe(`a "quoted" objective`)
})

test("unquote keeps unbalanced or unquoted text", () => {
  expect(Goal.unquote("Ship the release")).toBe("Ship the release")
  expect(Goal.unquote('"unbalanced')).toBe('"unbalanced')
  expect(Goal.unquote('"mismatched\'')).toBe('"mismatched\'')
})

test("describe formats status and reason", () => {
  const base = {
    id: "g1",
    objective: "Ship",
    rounds: 2,
    maxRounds: 50,
    boot: "b",
    updatedAt: 0,
  }
  expect(Goal.describe({ ...base, status: "active" })).toBe("Goal active: Ship")
  expect(Goal.describe({ ...base, status: "paused", reason: "Stopped by the user" })).toBe(
    "Goal paused: Ship\nStopped by the user",
  )
  expect(Goal.describe({ ...base, status: "complete", reason: "Done" })).toBe("Goal achieved: Ship\nDone")
})

test("truncate collapses whitespace and marks the cut", () => {
  expect(Goal.truncate("a\n  b\t c", 20)).toBe("a b c")
  expect(Goal.truncate("abcdefghij", 5)).toBe("abcd…")
  expect(Goal.truncate("short", 10)).toBe("short")
})

test("sameReason normalizes case and whitespace", () => {
  expect(Goal.sameReason(undefined, "r")).toBe(false)
  expect(Goal.sameReason("Waiting on  tests", "waiting on tests")).toBe(true)
  expect(Goal.sameReason("a", "b")).toBe(false)
})

test("usedToolsInHistory counts progress only after the goal message", () => {
  const sessionID = SessionID.make("ses_test")
  const goalUserMsg = (goalID = "g1"): SessionV1.WithParts => {
    const id = MessageID.ascending()
    return {
      info: {
        id,
        role: "user",
        sessionID,
        time: { created: 0 },
        agent: "build",
        model: { providerID: ProviderV2.ID.make("p"), modelID: ModelV2.ID.make("m") },
      },
      parts: [
        {
          id: PartID.ascending(),
          messageID: id,
          sessionID,
          type: "text",
          text: "go",
          metadata: { goalID },
        } as unknown as SessionV1.Part,
      ],
    }
  }
  const goalMsg = goalUserMsg()
  const assistant = (parts: unknown[]) => ({
    info: {
      id: MessageID.ascending(),
      role: "assistant" as const,
      sessionID,
      mode: "build" as const,
      agent: "build",
      path: { cwd: "/", root: "/" },
      cost: 0,
      tokens: { total: 0, input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
      modelID: ModelV2.ID.make("m"),
      providerID: ProviderV2.ID.make("p"),
      parentID: goalMsg.info.id,
      time: { created: 1 },
      finish: "tool-calls" as const,
    },
    parts: parts as unknown as SessionV1.Part[],
  })
  const toolMsg = assistant([{ type: "tool" }])
  const textMsg = assistant([{ type: "text", text: "thinking" }])

  // No goal message in view (e.g. after compaction) counts as progress.
  expect(Goal.usedToolsInHistory([toolMsg], "g1")).toBe(true)
  expect(Goal.usedToolsInHistory([goalMsg, toolMsg], "g1")).toBe(true)
  expect(Goal.usedToolsInHistory([goalMsg, textMsg], "g1")).toBe(false)
  // Tool use before the goal's last message does not count.
  expect(Goal.usedToolsInHistory([toolMsg, goalMsg], "g1")).toBe(false)
  expect(Goal.usedToolsInHistory([goalMsg, toolMsg], "other")).toBe(true)
})

test("render expands each placeholder once", () => {
  expect(Goal.render("x ${objective} y", { objective: "${objective}" })).toBe("x ${objective} y")
  expect(Goal.render("x ${missing} y", {})).toBe("x ${missing} y")
})

test("escape escapes HTML and objectiveBlock wraps it", () => {
  expect(Goal.escape("<a&b>")).toBe("&lt;a&amp;b&gt;")
  expect(Goal.objectiveBlock("x")).toBe("<untrusted_objective>\nx\n</untrusted_objective>")
})

// ---------------------------------------------------------------------------
// Service state ops and onIdle against sqlite
// ---------------------------------------------------------------------------

const ref = {
  providerID: ProviderV2.ID.make("test"),
  modelID: ModelV2.ID.make("test-model"),
}

const cfg = {
  provider: {
    test: {
      name: "Test",
      id: "test",
      env: [],
      npm: "@ai-sdk/openai-compatible",
      models: {
        "test-model": {
          id: "test-model",
          name: "Test Model",
          attachment: false,
          reasoning: false,
          temperature: false,
          tool_call: true,
          release_date: "2025-01-01",
          limit: { context: 100000, output: 10000 },
          cost: { input: 1_000_000, output: 0 },
          options: {},
        },
      },
      options: {
        apiKey: "test-key",
        baseURL: "http://localhost:1/v1",
      },
    },
  },
}

const agent = (): Agent.Info => ({
  name: "build",
  mode: "primary",
  options: {},
  permission: [{ permission: "*", pattern: "*", action: "allow" }],
})

// Verdicts are queued per test; each judge call shifts one off. Overflow entries
// exercise the two detection paths: a provider-error event mid-stream, and an
// LLMError failure thrown through the stream's error channel.
type Queued = { text: string } | { overflowEvent: true } | { overflowFailure: true }
const verdicts: Queued[] = []
const goalLLM = Layer.succeed(
  LLM.Service,
  LLM.Service.of({
    stream: () => {
      const next = verdicts.shift()
      if (next === undefined) return Stream.die(new Error("goal test: no queued verdict"))
      if ("overflowEvent" in next)
        return Stream.make(LLMEvent.providerError({ message: "prompt is too long", classification: "context-overflow" }))
      if ("overflowFailure" in next)
        return Stream.fail(
          new LLMError({
            module: "test",
            method: "test",
            reason: new InvalidRequestReason({ message: "prompt is too long", classification: "context-overflow" }),
          }),
        )
      return Stream.make(
        LLMEvent.textStart({ id: "v1" }),
        LLMEvent.textDelta({ id: "v1", text: next.text }),
        LLMEvent.textEnd({ id: "v1" }),
      )
    },
  }),
)

const summary = Layer.succeed(
  SessionSummary.Service,
  SessionSummary.Service.of({
    summarize: () => Effect.void,
    diff: () => Effect.succeed([]),
    computeDiff: () => Effect.succeed([]),
  }),
)

const root = LayerNode.group([
  Goal.node,
  Session.node,
  SessionProjector.node,
  Provider.node,
  Database.node,
  EventV2Bridge.node,
  SessionStatus.node,
  CrossSpawnSpawner.node,
])
const replacements = [
  [SessionSummary.node, summary],
  [RuntimeFlags.node, RuntimeFlags.layer({ experimentalEventSystem: true })],
] as const
const itGoal = testEffect(LayerNode.compile(root, [...replacements, [LLM.node, goalLLM]]))

const boot = Effect.fn("test.boot")(function* () {
  return {
    goal: yield* Goal.Service,
    session: yield* Session.Service,
    provider: yield* Provider.Service,
    database: yield* Database.Service,
  }
})

const userMsg = (sessionID: SessionID, text: string, goalID?: string): SessionV1.WithParts => {
  const id = MessageID.ascending()
  return {
    info: {
      id,
      role: "user",
      sessionID,
      time: { created: Date.now() },
      agent: "build",
      model: { providerID: ref.providerID, modelID: ref.modelID },
    },
    parts: [
      {
        id: PartID.ascending(),
        messageID: id,
        sessionID,
        type: "text",
        synthetic: goalID !== undefined,
        text,
        metadata: goalID === undefined ? undefined : { source: "goal", goalID },
      } as unknown as SessionV1.Part,
    ],
  }
}

const asUser = (history: SessionV1.WithParts[]) => history[history.length - 1].info as SessionV1.User

itGoal.live("set, pause, resume, and clear round-trip through the goal table", () =>
  provideTmpdirInstance(
    () =>
      Effect.gen(function* () {
        const { goal, session } = yield* boot()
        const chat = yield* session.create({})
        const created = yield* goal.set(chat.id, "Ship the release")
        expect(created.status).toBe("active")
        expect(created.rounds).toBe(0)
        expect(created.maxRounds).toBe(Goal.MAX_ROUNDS)
        expect(yield* goal.get(chat.id)).toEqual(created)

        yield* goal.pause(chat.id, "Paused by the user")
        const paused = yield* goal.get(chat.id)
        expect(paused?.status).toBe("paused")
        expect(paused?.reason).toBe("Paused by the user")
        // Pausing twice is a no-op and keeps the first reason.
        yield* goal.pause(chat.id, "other")
        expect((yield* goal.get(chat.id))?.reason).toBe("Paused by the user")

        const resumed = yield* goal.resume(chat.id)
        expect(resumed?.status).toBe("active")
        expect(resumed?.rounds).toBe(1)
        // Resuming an active goal does nothing.
        expect(yield* goal.resume(chat.id)).toBeUndefined()
        expect(yield* goal.get(chat.id)).toEqual(resumed)

        yield* goal.clear(chat.id)
        expect(yield* goal.get(chat.id)).toBeUndefined()
        // A cleared goal ignores pause and pauseActive.
        yield* goal.pauseActive(chat.id, "boom")
        expect(yield* goal.get(chat.id)).toBeUndefined()
      }),
    { config: cfg },
  ),
)

itGoal.live("a new set replaces an existing goal", () =>
  provideTmpdirInstance(
    () =>
      Effect.gen(function* () {
        const { goal, session } = yield* boot()
        const chat = yield* session.create({})
        const first = yield* goal.set(chat.id, "first")
        yield* goal.pause(chat.id, "why")
        const second = yield* goal.set(chat.id, "second")
        expect(second.id).not.toBe(first.id)
        expect(second.status).toBe("active")
        expect(second.objective).toBe("second")
        expect(yield* goal.get(chat.id)).toEqual(second)
      }),
    { config: cfg },
  ),
)

itGoal.live("pauseActive settles an active goal", () =>
  provideTmpdirInstance(
    () =>
      Effect.gen(function* () {
        const { goal, session } = yield* boot()
        const chat = yield* session.create({})
        yield* goal.set(chat.id, "Ship")
        yield* goal.pauseActive(chat.id, "The goal stopped after an error")
        const paused = yield* goal.get(chat.id)
        expect(paused?.status).toBe("paused")
        expect(paused?.reason).toBe("The goal stopped after an error")
      }),
    { config: cfg },
  ),
)

itGoal.live("onIdle settles a done verdict as complete", () =>
  provideTmpdirInstance(
    () =>
      Effect.gen(function* () {
        const { goal, session, provider } = yield* boot()
        const chat = yield* session.create({})
        const created = yield* goal.set(chat.id, "Ship the release")
        verdicts.push({ text: verdict({ verdict: "done", reason: "Everything merged" }) })
        const decision = yield* goal.onIdle({
          sessionID: chat.id,
          history: [userMsg(chat.id, Goal.kickoff(created.objective), created.id)],
          model: yield* provider.getModel(ref.providerID, ref.modelID),
          agent: agent(),
          lastUser: asUser([userMsg(chat.id, "kick", created.id)]),
        })
        expect(decision).toBeUndefined()
        const settled = yield* goal.get(chat.id)
        expect(settled?.status).toBe("complete")
        expect(settled?.reason).toBe("Everything merged")
      }),
    { config: cfg },
  ),
)

itGoal.live("onIdle continues with a fresh round when the history shows progress", () =>
  provideTmpdirInstance(
    () =>
      Effect.gen(function* () {
        const { goal, session, provider } = yield* boot()
        const chat = yield* session.create({})
        const created = yield* goal.set(chat.id, "Ship the release")
        // No goal message in the history: after a compaction this counts as progress.
        verdicts.push({ text: verdict({ reason: "Waiting on CI", next_step: "check logs" }) })
        const decision = yield* goal.onIdle({
          sessionID: chat.id,
          history: [],
          model: yield* provider.getModel(ref.providerID, ref.modelID),
          agent: agent(),
          lastUser: asUser([userMsg(chat.id, "kick", created.id)]),
        })
        expect(decision?.action).toBe("continue")
        if (decision?.action !== "continue") return
        expect(decision.goalID).toBe(created.id)
        expect(decision.text).toContain("Waiting on CI")
        expect(decision.text).toContain("Next step: check logs")
        const next = yield* goal.get(chat.id)
        expect(next?.rounds).toBe(1)
        expect(next?.stalls).toBe(0)
        expect(next?.reason).toBe("Waiting on CI")
      }),
    { config: cfg },
  ),
)

itGoal.live("onIdle accumulates stalls and pauses after three", () =>
  provideTmpdirInstance(
    () =>
      Effect.gen(function* () {
        const { goal, session, provider } = yield* boot()
        const chat = yield* session.create({})
        const created = yield* goal.set(chat.id, "Ship the release")
        const model = yield* provider.getModel(ref.providerID, ref.modelID)
        const agentInfo = agent()
        const stalled = [userMsg(chat.id, "continuation", created.id)]
        const run = (history: SessionV1.WithParts[]) =>
          goal.onIdle({
            sessionID: chat.id,
            history,
            model,
            agent: agentInfo,
            lastUser: asUser(history.length > 0 ? history : [userMsg(chat.id, "kick", created.id)]),
          })

        verdicts.push({ text: verdict({ reason: "Blocked on review" }) })
        expect((yield* run([]))?.action).toBe("continue")
        expect((yield* goal.get(chat.id))?.stalls).toBe(0)

        // Same reason and no tool calls since the continuation: a stall.
        verdicts.push({ text: verdict({ reason: "  blocked   on review " }) })
        expect((yield* run(stalled))?.action).toBe("continue")
        expect((yield* goal.get(chat.id))?.stalls).toBe(1)

        // A round with tool progress resets the counter.
        verdicts.push({ text: verdict({ reason: "moving again" }) })
        expect((yield* run([]))?.action).toBe("continue")
        expect((yield* goal.get(chat.id))?.stalls).toBe(0)

        verdicts.push({ text: verdict({ reason: "moving again" }) })
        expect((yield* run(stalled))?.action).toBe("continue")
        expect((yield* goal.get(chat.id))?.stalls).toBe(1)
        verdicts.push({ text: verdict({ reason: "moving again" }) })
        expect((yield* run(stalled))?.action).toBe("continue")
        expect((yield* goal.get(chat.id))?.stalls).toBe(2)
        verdicts.push({ text: verdict({ reason: "moving again" }) })
        expect(yield* run(stalled)).toBeUndefined()
        const settled = yield* goal.get(chat.id)
        expect(settled?.status).toBe("paused")
        expect(settled?.reason).toContain("Not making progress")
        void created
      }),
    { config: cfg },
  ),
)

itGoal.live("onIdle compacts once on overflow and pauses on a second", () =>
  provideTmpdirInstance(
    () =>
      Effect.gen(function* () {
        const { goal, session, provider } = yield* boot()
        const chat = yield* session.create({})
        const created = yield* goal.set(chat.id, "Ship the release")
        const model = yield* provider.getModel(ref.providerID, ref.modelID)
        const history = [userMsg(chat.id, "kick", created.id)]
        const run = () => goal.onIdle({ sessionID: chat.id, history, model, agent: agent(), lastUser: asUser(history) })

        // Event-channel overflow: the provider reports context-overflow mid-stream.
        verdicts.push({ overflowEvent: true })
        expect((yield* run())?.action).toBe("compact")
        expect((yield* goal.get(chat.id))?.status).toBe("active")

        // A second overflow in the same round cannot make progress by compacting again.
        verdicts.push({ overflowEvent: true })
        expect(yield* run()).toBeUndefined()
        const settled = yield* goal.get(chat.id)
        expect(settled?.status).toBe("paused")
        expect(settled?.reason).toContain("too large")
      }),
    { config: cfg },
  ),
)

itGoal.live("onIdle catches an overflow thrown through the error channel", () =>
  provideTmpdirInstance(
    () =>
      Effect.gen(function* () {
        const { goal, session, provider } = yield* boot()
        const chat = yield* session.create({})
        const created = yield* goal.set(chat.id, "Ship the release")
        verdicts.push({ overflowFailure: true })
        const decision = yield* goal.onIdle({
          sessionID: chat.id,
          history: [userMsg(chat.id, "kick", created.id)],
          model: yield* provider.getModel(ref.providerID, ref.modelID),
          agent: agent(),
          lastUser: asUser([userMsg(chat.id, "kick", created.id)]),
        })
        expect(decision?.action).toBe("compact")
        expect((yield* goal.get(chat.id))?.status).toBe("active")
      }),
    { config: cfg },
  ),
)

itGoal.live("onIdle pauses a goal from an older process and at the round limit", () =>
  provideTmpdirInstance(
    () =>
      Effect.gen(function* () {
        const { goal, session, provider, database } = yield* boot()
        const chat = yield* session.create({})
        yield* goal.set(chat.id, "Ship the release")
        const model = yield* provider.getModel(ref.providerID, ref.modelID)
        const history = [userMsg(chat.id, "kick", "any")]
        const run = () => goal.onIdle({ sessionID: chat.id, history, model, agent: agent(), lastUser: asUser(history) })

        // A goal armed by an earlier process pauses instead of continuing.
        yield* database.db
          .update(GoalTable)
          .set({ boot: "stale-boot" })
          .where(eq(GoalTable.session_id, chat.id))
          .run()
          .pipe(Effect.orDie)
        expect(yield* run()).toBeUndefined()
        const stale = yield* goal.get(chat.id)
        expect(stale?.status).toBe("paused")
        expect(stale?.reason).toContain("server restarted")

        // At the round limit the goal pauses with the limit message.
        yield* goal.clear(chat.id)
        yield* goal.set(chat.id, "Ship the release")
        yield* database.db
          .update(GoalTable)
          .set({ rounds: Goal.MAX_ROUNDS })
          .where(eq(GoalTable.session_id, chat.id))
          .run()
          .pipe(Effect.orDie)
        expect(yield* run()).toBeUndefined()
        const limited = yield* goal.get(chat.id)
        expect(limited?.status).toBe("paused")
        expect(limited?.reason).toContain("limit of 50 rounds")
      }),
    { config: cfg },
  ),
)

itGoal.live("onIdle pauses when the reviewer gives no usable verdict twice", () =>
  provideTmpdirInstance(
    () =>
      Effect.gen(function* () {
        const { goal, session, provider } = yield* boot()
        const chat = yield* session.create({})
        const created = yield* goal.set(chat.id, "Ship the release")
        // First judge returns unparseable text, engine retries once, still unparseable.
        verdicts.push({ text: "I think it went fine" }, { text: "still no json" })
        const decision = yield* goal.onIdle({
          sessionID: chat.id,
          history: [userMsg(chat.id, "kick", created.id)],
          model: yield* provider.getModel(ref.providerID, ref.modelID),
          agent: agent(),
          lastUser: asUser([userMsg(chat.id, "kick", created.id)]),
        })
        expect(decision).toBeUndefined()
        const settled = yield* goal.get(chat.id)
        expect(settled?.status).toBe("paused")
        expect(settled?.reason).toContain("no usable verdict")
      }),
    { config: cfg },
  ),
)

itGoal.live("onIdle is a no-op without an active goal", () =>
  provideTmpdirInstance(
    () =>
      Effect.gen(function* () {
        const { goal, session, provider } = yield* boot()
        const chat = yield* session.create({})
        const model = yield* provider.getModel(ref.providerID, ref.modelID)
        expect(
          yield* goal.onIdle({
            sessionID: chat.id,
            history: [],
            model,
            agent: agent(),
            lastUser: asUser([userMsg(chat.id, "kick")]),
          }),
        ).toBeUndefined()
      }),
    { config: cfg },
  ),
)

itGoal.live("reminder restates the objective only when it is not in view", () =>
  provideTmpdirInstance(
    () =>
      Effect.gen(function* () {
        const { goal, session } = yield* boot()
        const chat = yield* session.create({})
        const created = yield* goal.set(chat.id, "Ship the release")
        // Objective in view: no reminder.
        expect(
          yield* goal.reminder({
            sessionID: chat.id,
            history: [userMsg(chat.id, Goal.kickoff(created.objective), created.id)],
          }),
        ).toBeUndefined()
        // Objective compacted away: reminder carries it.
        const reminder = yield* goal.reminder({ sessionID: chat.id, history: [userMsg(chat.id, "unrelated", created.id)] })
        expect(reminder).toContain("Ship the release")
        // Paused goal: no reminder.
        yield* goal.pause(chat.id, "why")
        expect(yield* goal.reminder({ sessionID: chat.id, history: [userMsg(chat.id, "unrelated", created.id)] })).toBeUndefined()
      }),
    { config: cfg },
  ),
)
