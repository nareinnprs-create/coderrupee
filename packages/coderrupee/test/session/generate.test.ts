import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { Location } from "@coderrupee/core/location"
import { SessionProjector } from "@coderrupee/core/session/projector"
import { CrossSpawnSpawner } from "@coderrupee/core/cross-spawn-spawner"
import { Provider } from "@/provider/provider"
import { ProviderV2 } from "@coderrupee/core/provider"
import { ModelV2 } from "@coderrupee/core/model"
import { Session } from "@/session/session"
import { InvalidRequestReason, LLMError, LLMEvent } from "@coderrupee/llm"
import { expect, test } from "bun:test"
import { Cause, Effect, Exit, Layer, Stream } from "effect"
import { SessionPrompt } from "../../src/session/prompt"
import { Schedule } from "../../src/session/schedule"
import { LLM, type StreamInput } from "../../src/session/llm"
import { MessageID, PartID, SessionID } from "../../src/session/schema"
import { SessionSummary } from "../../src/session/summary"
import { locationFromInstance, withTmpdirInstance } from "../fixture/fixture"
import { RuntimeFlags } from "@/effect/runtime-flags"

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

// Each queued entry is consumed by one generate call; every call's input is captured for assertions.
type Queued = { text: string } | { overflowFailure: true } | { otherFailure: true }
const queued: Queued[] = []
const calls: StreamInput[] = []

const generateLLM = Layer.succeed(
  LLM.Service,
  LLM.Service.of({
    stream: (input) => {
      calls.push(input)
      const next = queued.shift()
      if (next === undefined) return Stream.die(new Error("generate test: nothing queued"))
      if ("overflowFailure" in next)
        return Stream.fail(
          new LLMError({
            module: "test",
            method: "test",
            reason: new InvalidRequestReason({ message: "prompt is too long", classification: "context-overflow" }),
          }),
        )
      if ("otherFailure" in next)
        return Stream.fail(
          new LLMError({
            module: "test",
            method: "test",
            reason: new InvalidRequestReason({ message: "boom" }),
          }),
        )
      return Stream.make(
        LLMEvent.textStart({ id: "a1" }),
        LLMEvent.textDelta({ id: "a1", text: next.text }),
        LLMEvent.textEnd({ id: "a1" }),
      )
    },
  }),
)

const summary = Layer.mock(SessionSummary.Service, {
  summarize: () => Effect.void,
  diff: () => Effect.succeed([]),
  computeDiff: () => Effect.succeed([]),
})

// Keeps the graph free of schedule tables and cron loops; generate never touches schedules.
const scheduleStub = Layer.mock(Schedule.Service, {})

const root = LayerNode.group([SessionPrompt.node, Session.node, SessionProjector.node, CrossSpawnSpawner.node])
const replacements = [
  [SessionSummary.node, summary],
  [Schedule.node, scheduleStub],
  [RuntimeFlags.node, RuntimeFlags.layer({ experimentalEventSystem: true })],
  [Location.node, locationFromInstance],
] as const

const rootLayer = LayerNode.compile(root, [...replacements, [LLM.node, generateLLM]])

// prompt.test.ts-style rigs build their layer outside any instance scope, so build-time config.get()
// calls die with "InstanceRef not provided" (prompt.test.ts is 0/45 on Windows for this reason).
// Building the layer inside withTmpdirInstance's scope gives the build a real instance and the
// tmpdir coderrupee.json, matching how production builds these layers.
const itGenerate = <A, E>(
  name: string,
  value: () => Effect.Effect<A, E, SessionPrompt.Service | Session.Service>,
  ms = 240_000,
) =>
  test(
    name,
    () =>
      Effect.gen(function* () {
        // Build inside the instance context so build-time config.get() sees InstanceRef,
        // matching production where layers are served against a live instance.
        const exit = yield* value()
          .pipe(Effect.provide(rootLayer), Effect.exit)
          .pipe(withTmpdirInstance({ config: cfg }), Effect.scoped)
        if (Exit.isFailure(exit)) {
          for (const error of Cause.prettyErrors(exit.cause)) yield* Effect.logError(error)
        }
        return yield* exit
      }).pipe(Effect.runPromise),
    ms,
  )

const boot = Effect.fn("test.boot")(function* () {
  return {
    prompt: yield* SessionPrompt.Service,
    session: yield* Session.Service,
  }
})

const seedUser = Effect.fn("test.seedUser")(function* (sessionID: SessionID, text: string) {
  const session = yield* Session.Service
  const msg = yield* session.updateMessage({
    id: MessageID.ascending(),
    role: "user",
    sessionID,
    agent: "build",
    model: ref,
    time: { created: Date.now() },
  })
  yield* session.updatePart({
    id: PartID.ascending(),
    messageID: msg.id,
    sessionID,
    type: "text",
    text,
  })
  return msg
})

itGenerate(
  "generate answers from the last user turn without touching history",
  () =>
    Effect.gen(function* () {
          const { prompt, session } = yield* boot()
          const chat = yield* session.create({})
          yield* seedUser(chat.id, "remember the plan: ship it")
          queued.push({ text: "side answer" })

          const answer = yield* prompt.generate({ sessionID: chat.id, prompt: "what was the plan?" })
          expect(answer).toBe("side answer")

          const input = calls.at(-1)!
          expect(input.toolChoice).toBe("none")
          expect(input.agent.name).toBe("build")
          expect(input.model.id).toBe(ref.modelID)
          const lastMsg = input.messages.at(-1)!
          expect(lastMsg.role).toBe("user")
          expect(lastMsg.content).toContain("what was the plan?")
          expect(lastMsg.content).toContain("Do not call any tools")
          // The side question must not add messages to the session.
          const history = yield* session.messages({ sessionID: chat.id })
          expect(history).toHaveLength(1)
          expect(history[0].parts.every((part) => part.type === "text" && part.text === "remember the plan: ship it"))
            .toBe(true)
        }),
  240_000,
)

itGenerate(
  "generate falls back to the default agent on empty history",
  () =>
    Effect.gen(function* () {
          const { prompt, session } = yield* boot()
          const chat = yield* session.create({})
          queued.push({ text: "fresh answer" })

          const answer = yield* prompt.generate({ sessionID: chat.id, prompt: "anyone there?" })
          expect(answer).toBe("fresh answer")
          const input = calls.at(-1)!
          expect(input.agent.mode).toBe("primary")
          expect(input.model.id).toBe(ref.modelID)
        }),
  240_000,
)

itGenerate(
  "context overflow failures map to GenerateError with overflow",
  () =>
    Effect.gen(function* () {
          const { prompt, session } = yield* boot()
          const chat = yield* session.create({})
          yield* seedUser(chat.id, "long history")
          queued.push({ overflowFailure: true })

          const error = yield* Effect.flip(prompt.generate({ sessionID: chat.id, prompt: "summarize?" }))
          expect(error._tag).toBe("SessionPromptGenerateError")
          expect(error.overflow).toBe(true)
        }),
  240_000,
)

itGenerate(
  "unexpected LLM failures map to GenerateError without overflow",
  () =>
    Effect.gen(function* () {
          const { prompt, session } = yield* boot()
          const chat = yield* session.create({})
          yield* seedUser(chat.id, "history")
          queued.push({ otherFailure: true })

          const error = yield* Effect.flip(prompt.generate({ sessionID: chat.id, prompt: "why?" }))
          expect(error._tag).toBe("SessionPromptGenerateError")
          expect(error.overflow).toBeUndefined()
        }),
  240_000,
)
