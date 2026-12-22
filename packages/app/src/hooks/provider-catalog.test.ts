import { expect, test } from "bun:test"
import { parseModelReference, resolveDefaultModel } from "./provider-catalog"

test("parses provider at the first slash and keeps slashes in the model ID", () => {
  expect(parseModelReference("cloudflare-2/@cf/zai-org/glm-5.3")).toEqual({
    providerID: "cloudflare-2",
    modelID: "@cf/zai-org/glm-5.3",
  })
  expect(parseModelReference("openai/gpt-5#high")).toEqual({
    providerID: "openai",
    modelID: "gpt-5",
    variant: "high",
  })
  expect(parseModelReference("openrouter/meta/llama#low")).toEqual({
    providerID: "openrouter",
    modelID: "meta/llama",
    variant: "low",
  })
  expect(parseModelReference("no-separator")).toBeUndefined()
  expect(parseModelReference("provider/")).toBeUndefined()
})

test("resolveDefaultModel prefers the server default and parses legacy config strings", () => {
  expect(resolveDefaultModel({ providerID: "openai", modelID: "gpt-5" }, "anthropic/claude")).toEqual({
    providerID: "openai",
    modelID: "gpt-5",
  })
  expect(resolveDefaultModel(undefined, "cloudflare-2/@cf/zai-org/glm-5.3#thinking")).toEqual({
    providerID: "cloudflare-2",
    modelID: "@cf/zai-org/glm-5.3",
    variant: "thinking",
  })
  expect(resolveDefaultModel(null, undefined)).toBeUndefined()
  expect(resolveDefaultModel(undefined, { providerID: "openai", model: "gpt-5", variant: "high" })).toEqual({
    providerID: "openai",
    modelID: "gpt-5",
    variant: "high",
  })
})
