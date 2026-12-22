import { expect, test } from "bun:test"
import { DEFAULT_MODEL_LIMITS, validateCustomProvider } from "./dialog-custom-provider-form"

const form = {
  providerID: "myprovider",
  name: "My Provider",
  baseURL: "https://api.example.test/v1",
  apiKey: "sk-test",
  models: [{ row: "row-1", id: "model-a", name: "Model A", err: {} }],
  headers: [{ row: "row-2", key: "X-Test", value: "1", err: {} }],
  err: {},
}

const t = (key: string) => key

test("builds a v1 custom provider with inline key and default model limits", () => {
  const output = validateCustomProvider({
    form,
    t,
    disabledProviders: [],
    existingProviderIDs: new Set(),
  })

  expect(output.result).toEqual({
    providerID: "myprovider",
    name: "My Provider",
    key: "sk-test",
    config: {
      npm: "@ai-sdk/openai-compatible",
      name: "My Provider",
      options: {
        baseURL: "https://api.example.test/v1",
        apiKey: "sk-test",
        headers: { "X-Test": "1" },
      },
      models: {
        "model-a": { name: "Model A", limit: DEFAULT_MODEL_LIMITS },
      },
    },
  })
})

test("env syntax stays on the provider and editing allows its own ID", () => {
  const output = validateCustomProvider({
    form: { ...form, apiKey: "{env:MY_PROVIDER_KEY}", headers: [{ row: "row-2", key: "", value: "", err: {} }] },
    t,
    disabledProviders: [],
    existingProviderIDs: new Set(["myprovider"]),
    editingID: "myprovider",
  })

  expect(output.err.providerID).toBeUndefined()
  expect(output.result?.config.env).toEqual(["MY_PROVIDER_KEY"])
  expect(output.result?.config.options).not.toHaveProperty("apiKey")

  const conflict = validateCustomProvider({
    form: { ...form, providerID: "other" },
    t,
    disabledProviders: [],
    existingProviderIDs: new Set(["other"]),
  })

  expect(conflict.err.providerID).toBe("provider.custom.error.providerID.exists")
})
