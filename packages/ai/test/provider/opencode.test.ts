import { describe, expect } from "bun:test"
import { ConfigProvider, Effect, Layer } from "effect"
import { ai, DecisionClient } from "../../src/effect.js"
import { CoderRupee } from "../../src/providers.js"
import { it } from "../lib/effect.js"
import { dynamicResponse, json, type Handler } from "../lib/http.js"

const client = (handler: Handler) => DecisionClient.layer.pipe(Layer.provide(dynamicResponse(handler)))
const withEnv = (env: Record<string, string>) => Effect.provide(ConfigProvider.layer(ConfigProvider.fromEnv({ env })))

const decide = (env: Record<string, string>, authorization: string) =>
  ai.decision
    .generate({
      model: CoderRupee.configure().decision("jev-1.13"),
      input: { ticket: "hello" },
      questions: [
        {
          name: "greeting",
          type: "choice",
          instructions: "Is this a greeting?",
          choices: [{ value: true }, { value: false }],
        },
      ],
    })
    .pipe(
      Effect.provide(
        client((input) => {
          expect(input.request.url).toBe("https://opencode.ai/inference/systemone/v1/systemone")
          expect(input.request.headers.authorization).toBe(authorization)
          return Effect.succeed(
            json(input, {
              model: "jev-1.13.0",
              answers: {
                greeting: {
                  type: "choice",
                  choice: "true",
                  probabilities: { true: 0.99, false: 0.01 },
                  confidence: 0.99,
                },
              },
              usage: { input_tokens: 1, output_tokens: 1 },
            }),
          )
        }),
      ),
      withEnv(env),
    )

describe("CoderRupee provider", () => {
  it.effect("prefers CODERRUPEE_API_KEY over legacy OPENCODE_API_KEY", () =>
    decide({ CODERRUPEE_API_KEY: "new-key", OPENCODE_API_KEY: "legacy-key" }, "Bearer new-key").pipe(Effect.asVoid),
  )

  it.effect("falls back to legacy OPENCODE_API_KEY", () =>
    decide({ OPENCODE_API_KEY: "legacy-key" }, "Bearer legacy-key").pipe(Effect.asVoid),
  )
})
