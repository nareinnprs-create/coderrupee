import { expect, test } from "bun:test"
import type { Provider } from "@/runtime/server/types"
import { mergeConfiguredProviders } from "./list"

const provider = (id: string, name = id): Provider => ({
  id,
  name,
  source: "api",
  env: [],
  options: {},
  models: {},
})

test("keeps disabled and keyless configured providers visible next to the server catalog", () => {
  const connected = [provider("openai", "OpenAI")]
  const config = {
    disabled_providers: ["openai", "cloudflare-2"],
    providers: {
      "cloudflare-2": {
        name: "Cloudflare",
        api: { type: "aisdk", package: "@ai-sdk/openai-compatible", url: "https://api.example.test/v1" },
        models: { m: { name: "M" } },
      },
      keyless: {
        name: "Keyless Local",
        api: { type: "aisdk", package: "@ai-sdk/openai-compatible", url: "http://localhost:1234/v1" },
        models: { local: { name: "Local" } },
      },
      overridden: { name: "Overridden Built-in" },
    },
  }

  const result = mergeConfiguredProviders(connected, config)
  const byID = new Map(result.map((item) => [item.id, item]))

  expect(byID.get("openai")).toMatchObject({ name: "OpenAI", disabled: true })
  expect(byID.get("cloudflare-2")).toMatchObject({
    name: "Cloudflare",
    source: "custom",
    disabled: true,
    integrationID: "cloudflare-2",
  })
  expect(byID.get("keyless")).toMatchObject({ name: "Keyless Local", source: "custom" })
  expect(byID.get("keyless")?.disabled).toBeUndefined()
  expect(byID.get("overridden")).toMatchObject({ name: "Overridden Built-in", source: "config" })
  expect(result).toHaveLength(4)
})

test("reads v1 provider config entries and enabled_providers allowlists", () => {
  const config = {
    enabled_providers: ["allowed"],
    provider: {
      allowed: { name: "Allowed", npm: "@ai-sdk/openai-compatible", options: { baseURL: "https://x.test" } },
      blocked: { name: "Blocked", npm: "@ai-sdk/openai-compatible", options: { baseURL: "https://y.test" } },
    },
  }

  const byID = new Map(mergeConfiguredProviders([], config).map((item) => [item.id, item]))

  expect(byID.get("allowed")?.disabled).toBeUndefined()
  expect(byID.get("blocked")?.disabled).toBe(true)
  expect(byID.get("allowed")?.source).toBe("custom")
})

test("keeps local model presets visible when the catalog drops a disabled preset", () => {
  const result = mergeConfiguredProviders([], {
    localModels: { ollama: { url: "http://localhost:11434" } },
    disabled_providers: ["ollama"],
  })

  expect(result).toEqual([
    {
      id: "ollama",
      name: "ollama",
      source: "config",
      env: [],
      disabled: true,
      options: {},
      models: {},
    },
  ])
})
