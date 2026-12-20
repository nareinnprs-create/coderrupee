import { describe, expect, test } from "bun:test"
import { SessionV1 } from "@coderrupee/core/v1/session"
import { SessionProjector } from "@coderrupee/core/session/projector"
import { Ripgrep } from "@coderrupee/core/ripgrep"
import { CrossSpawnSpawner } from "@coderrupee/core/cross-spawn-spawner"
import { Effect } from "effect"
import { AppNodeBuilder } from "@coderrupee/core/effect/app-node-builder"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { Location } from "@coderrupee/core/location"
import { Session } from "@/session/session"
import { SessionPrompt } from "../../src/session/prompt"
import { testEffect } from "../lib/effect"
import { provideTmpdirServer, locationFromInstance } from "../fixture/fixture"
import { TestLLMServer } from "../lib/llm-server"
import { testProviderConfig } from "../lib/test-provider"

const providerCfg = (url: string) => ({
  ...testProviderConfig(url),
  model: "test/test-model",
})

const appLayer = AppNodeBuilder.build(
  LayerNode.group([SessionPrompt.node, Session.node, SessionProjector.node, Ripgrep.node]),
  [[Location.node, locationFromInstance]],
)

const it = testEffect(
  LayerNode.compile(
    LayerNode.group([
      LayerNode.make({ service: TestLLMServer, layer: TestLLMServer.layer, deps: [] }),
      CrossSpawnSpawner.node,
    ]),
  ),
)

const bodyIncludes = (text: string) => (hit: { body: Record<string, unknown> }) =>
  JSON.stringify(hit.body).includes(text)

describe("StructuredOutput Integration", () => {
  it.live(
    "produces structured output with simple schema",
    () =>
      provideTmpdirServer(
        ({ llm }) =>
          Effect.gen(function* () {
            const prompt = yield* SessionPrompt.Service
            const sessions = yield* Session.Service
            const session = yield* sessions.create({ title: "Structured Output Test" })

            yield* llm.toolMatch(bodyIncludes("What is 2 + 2? Provide a simple answer."), "StructuredOutput", {
              answer: 4,
              explanation: "2 + 2 equals 4.",
            })

            const result = yield* prompt.prompt({
              sessionID: session.id,
              parts: [
                {
                  type: "text",
                  text: "What is 2 + 2? Provide a simple answer.",
                },
              ],
              format: new SessionV1.OutputFormatJsonSchema({
                type: "json_schema",
                schema: {
                  type: "object",
                  properties: {
                    answer: { type: "number", description: "The numerical answer" },
                    explanation: { type: "string", description: "Brief explanation" },
                  },
                  required: ["answer"],
                },
                retryCount: 0,
              }),
            })

            // Verify structured output was captured (only on assistant messages)
            expect(result.info.role).toBe("assistant")
            if (result.info.role === "assistant") {
              expect(result.info.structured).toBeDefined()
              expect(typeof result.info.structured).toBe("object")

              const output = result.info.structured as any
              expect(output.answer).toBe(4)

              // Verify no error was set
              expect(result.info.error).toBeUndefined()
            }
          }).pipe(Effect.provide(appLayer)),
        { git: true, config: providerCfg },
      ),
    60000,
  )

  it.live(
    "produces structured output with nested objects",
    () =>
      provideTmpdirServer(
        ({ llm }) =>
          Effect.gen(function* () {
            const prompt = yield* SessionPrompt.Service
            const sessions = yield* Session.Service
            const session = yield* sessions.create({ title: "Nested Schema Test" })

            yield* llm.toolMatch(bodyIncludes("Tell me about Anthropic company in a structured format."), "StructuredOutput", {
              company: {
                name: "Anthropic",
                founded: 2021,
              },
              products: ["Claude"],
            })

            const result = yield* prompt.prompt({
              sessionID: session.id,
              parts: [
                {
                  type: "text",
                  text: "Tell me about Anthropic company in a structured format.",
                },
              ],
              format: new SessionV1.OutputFormatJsonSchema({
                type: "json_schema",
                schema: {
                  type: "object",
                  properties: {
                    company: {
                      type: "object",
                      properties: {
                        name: { type: "string" },
                        founded: { type: "number" },
                      },
                      required: ["name", "founded"],
                    },
                    products: {
                      type: "array",
                      items: { type: "string" },
                    },
                  },
                  required: ["company"],
                },
                retryCount: 0,
              }),
            })

            // Verify structured output was captured (only on assistant messages)
            expect(result.info.role).toBe("assistant")
            if (result.info.role === "assistant") {
              expect(result.info.structured).toBeDefined()
              const output = result.info.structured as any

              expect(output.company).toBeDefined()
              expect(output.company.name).toBe("Anthropic")
              expect(typeof output.company.founded).toBe("number")

              if (output.products) {
                expect(Array.isArray(output.products)).toBe(true)
              }

              // Verify no error was set
              expect(result.info.error).toBeUndefined()
            }
          }).pipe(Effect.provide(appLayer)),
        { git: true, config: providerCfg },
      ),
    60000,
  )

  it.live(
    "works with text outputFormat (default)",
    () =>
      provideTmpdirServer(
        ({ llm }) =>
          Effect.gen(function* () {
            const prompt = yield* SessionPrompt.Service
            const sessions = yield* Session.Service
            const session = yield* sessions.create({ title: "Text Output Test" })

            yield* llm.textMatch(bodyIncludes("Say hello."), "hello")

            const result = yield* prompt.prompt({
              sessionID: session.id,
              parts: [
                {
                  type: "text",
                  text: "Say hello.",
                },
              ],
              format: new SessionV1.OutputFormatText({
                type: "text",
              }),
            })

            // Verify no structured output (text mode) and no error
            expect(result.info.role).toBe("assistant")
            if (result.info.role === "assistant") {
              expect(result.info.structured).toBeUndefined()
              expect(result.info.error).toBeUndefined()
            }

            // Verify we got a response with parts
            expect(result.parts.length).toBeGreaterThan(0)
          }).pipe(Effect.provide(appLayer)),
        { git: true, config: providerCfg },
      ),
    60000,
  )

  it.live(
    "stores outputFormat on user message",
    () =>
      provideTmpdirServer(
        ({ llm }) =>
          Effect.gen(function* () {
            const prompt = yield* SessionPrompt.Service
            const sessions = yield* Session.Service
            const session = yield* sessions.create({ title: "OutputFormat Storage Test" })

            yield* llm.toolMatch(bodyIncludes("What is 1 + 1?"), "StructuredOutput", {
              result: 2,
            })

            yield* prompt.prompt({
              sessionID: session.id,
              parts: [
                {
                  type: "text",
                  text: "What is 1 + 1?",
                },
              ],
              format: new SessionV1.OutputFormatJsonSchema({
                type: "json_schema",
                schema: {
                  type: "object",
                  properties: {
                    result: { type: "number" },
                  },
                  required: ["result"],
                },
                retryCount: 3,
              }),
            })

            // Get all messages from session
            const messages = yield* sessions.messages({ sessionID: session.id })
            const userMessage = messages.find((m) => m.info.role === "user")

            // Verify outputFormat was stored on user message
            expect(userMessage).toBeDefined()
            if (userMessage?.info.role === "user") {
              expect(userMessage.info.format).toBeDefined()
              expect(userMessage.info.format?.type).toBe("json_schema")
              if (userMessage.info.format?.type === "json_schema") {
                expect(userMessage.info.format.retryCount).toBe(3)
              }
            }
          }).pipe(Effect.provide(appLayer)),
        { git: true, config: providerCfg },
      ),
    60000,
  )

  test("unit test: StructuredOutputError is properly structured", () => {
    const error = new SessionV1.StructuredOutputError({
      message: "Failed to produce valid structured output after 3 attempts",
      retries: 3,
    })

    expect(error.name).toBe("StructuredOutputError")
    expect(error.data.message).toContain("3 attempts")
    expect(error.data.retries).toBe(3)

    const obj = error.toObject()
    expect(obj.name).toBe("StructuredOutputError")
    expect(obj.data.retries).toBe(3)
  })
})
