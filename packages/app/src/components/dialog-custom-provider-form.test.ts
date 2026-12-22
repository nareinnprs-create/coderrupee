import { expect, test } from "bun:test"
import {
  buildCustomProviderDeletePatch,
  buildCustomProviderPatch,
  buildProviderEnabledPatch,
  customProviderFormValues,
  DEFAULT_MODEL_LIMITS,
  inlineCredentialPatch,
  isProviderDisabled,
  isRedactedSecret,
  validateCustomProvider,
} from "./dialog-custom-provider-form"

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

type PatchShape = {
  provider?: Record<string, Record<string, unknown>>
  providers?: Record<string, Record<string, unknown>>
  disabled_providers?: string[]
  enabled_providers?: string[]
}

const providerPatch = (patch: Record<string, unknown>, key: "provider" | "providers", id: string) => {
  const entry = (patch as PatchShape)[key]?.[id]
  if (!entry) throw new Error(`missing ${key}.${id}`)
  return entry
}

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

test("editing preserves existing model limits, cost, options, variants and headers", () => {
  const existing = {
    npm: "@ai-sdk/openai-compatible",
    name: "Cloudflare",
    options: {
      baseURL: "https://api.example.test/v1",
      apiKey: "[redacted]",
      timeout: 30000,
      headers: { "X-Keep": "1", "X-Drop": "2" },
    },
    models: {
      "glm-5": {
        name: "GLM 5",
        limit: { context: 1_048_576, output: 16_384 },
        cost: { input: 0.2, output: 0.8 },
        options: { reasoningEffort: "high" },
        variants: { thinking: { effort: "high" } },
        headers: { "X-Model": "1" },
      },
      "old-model": { name: "Old", limit: { context: 4096, output: 1024 } },
    },
    disabled: false,
  }

  const editingForm = {
    providerID: "cloudflare",
    name: "Cloudflare",
    baseURL: "https://api.example.test/v1",
    apiKey: "",
    apiKeyPresent: true,
    apiKeyClear: false,
    models: [
      { row: "row-1", id: "glm-5", originalID: "glm-5", name: "GLM 5 Renamed", err: {} },
      { row: "row-2", id: "new-model", name: "New", err: {} },
    ],
    headers: [{ row: "row-3", key: "X-Keep", value: "1", originalKey: "X-Keep", err: {} }],
    err: {},
  }

  const validation = validateCustomProvider({
    form: editingForm,
    t,
    disabledProviders: [],
    existingProviderIDs: new Set(["cloudflare"]),
    editingID: "cloudflare",
    existing,
  })

  expect(validation.result?.config.models["glm-5"]).toEqual({
    ...existing.models["glm-5"],
    name: "GLM 5 Renamed",
  })
  expect(validation.result?.config.models["new-model"]).toEqual({
    name: "New",
    limit: DEFAULT_MODEL_LIMITS,
  })

  const output = buildCustomProviderPatch({
    form: editingForm,
    existing,
    sourceKey: "provider",
    disabledProviders: [],
    editingID: "cloudflare",
  })

  expect(output.patch).toEqual({
    provider: {
      cloudflare: {
        name: "Cloudflare",
        npm: "@ai-sdk/openai-compatible",
        options: {
          baseURL: "https://api.example.test/v1",
          headers: { "X-Keep": "1", "X-Drop": null },
        },
        models: {
          "glm-5": { name: "GLM 5 Renamed" },
          "new-model": { name: "New", limit: DEFAULT_MODEL_LIMITS },
          "old-model": null,
        },
      },
    },
  })
  // Left blank with an existing key: the key is never sent back, so redaction cannot overwrite it.
  expect(JSON.stringify(output.patch)).not.toContain("apiKey")
  expect(output.removedModels).toEqual(["old-model"])
  expect(output.removedHeaders).toEqual(["X-Drop"])
})

test("explicit API key removal sends a deletion tombstone and entering a key sends the new value", () => {
  const existing = {
    npm: "@ai-sdk/openai-compatible",
    name: "P",
    options: { baseURL: "https://api.example.test/v1", apiKey: "[redacted]" },
    models: {},
  }
  const baseForm = {
    providerID: "p",
    name: "P",
    baseURL: "https://api.example.test/v1",
    apiKey: "",
    apiKeyPresent: true,
    apiKeyClear: true,
    models: [{ row: "r", id: "m", name: "M", err: {} }],
    headers: [],
    err: {},
  }

  const cleared = buildCustomProviderPatch({
    form: baseForm,
    existing,
    sourceKey: "provider",
    disabledProviders: [],
    editingID: "p",
  })
  expect(providerPatch(cleared.patch, "provider", "p").options).toEqual({
    baseURL: "https://api.example.test/v1",
    apiKey: null,
  })

  const replaced = buildCustomProviderPatch({
    form: { ...baseForm, apiKey: "sk-new", apiKeyClear: false },
    existing,
    sourceKey: "provider",
    disabledProviders: [],
    editingID: "p",
  })
  expect((providerPatch(replaced.patch, "provider", "p").options as Record<string, unknown>).apiKey).toBe("sk-new")
})

test("redacted config loads a blank key, marks it present and keeps redacted headers until replaced", () => {
  const existing = {
    npm: "@ai-sdk/openai-compatible",
    name: "Redacted",
    options: {
      baseURL: "https://api.example.test/v1",
      apiKey: "[redacted]",
      headers: { Authorization: "[redacted]", "X-Trace": "1" },
    },
    models: { m: { name: "M" } },
  }

  const values = customProviderFormValues(existing, "provider")
  expect(values.apiKey).toBe("")
  expect(values.apiKeyPresent).toBe(true)
  expect(values.headers[0]).toMatchObject({ key: "Authorization", value: "", redacted: true })

  const output = validateCustomProvider({
    form: {
      providerID: "redacted",
      name: "Redacted",
      baseURL: "https://api.example.test/v1",
      apiKey: "",
      apiKeyPresent: true,
      models: [{ row: "r", id: "m", originalID: "m", name: "M", err: {} }],
      headers: [
        { row: "h1", key: "Authorization", value: "", originalKey: "Authorization", redacted: true, err: {} },
        { row: "h2", key: "X-Trace", value: "1", originalKey: "X-Trace", err: {} },
      ],
      err: {},
    },
    t,
    disabledProviders: [],
    existingProviderIDs: new Set(["redacted"]),
    editingID: "redacted",
    existing,
  })
  expect(output.result).toBeDefined()

  const patch = buildCustomProviderPatch({
    form: {
      providerID: "redacted",
      name: "Redacted",
      baseURL: "https://api.example.test/v1",
      apiKey: "",
      apiKeyPresent: true,
      models: [{ row: "r", id: "m", originalID: "m", name: "M", err: {} }],
      headers: [
        { row: "h1", key: "Authorization", value: "", originalKey: "Authorization", redacted: true, err: {} },
        { row: "h2", key: "X-Trace", value: "1", originalKey: "X-Trace", err: {} },
      ],
      err: {},
    },
    existing,
    sourceKey: "provider",
    disabledProviders: [],
    editingID: "redacted",
  })
  const options = providerPatch(patch.patch, "provider", "redacted").options as Record<string, unknown>
  expect(options.headers).toEqual({ "X-Trace": "1" })
  expect(options).not.toHaveProperty("apiKey")
  expect(isRedactedSecret("[redacted]")).toBe(true)
  expect(isRedactedSecret("sk-real")).toBe(false)
})

test("editing a v2 providers entry preserves api/request fields and deletes under providers", () => {
  const existing = {
    name: "V2",
    api: {
      type: "aisdk",
      package: "@ai-sdk/openai-compatible",
      url: "https://api.example.test/v1",
      settings: { apiKey: "[redacted]", timeout: 5000 },
    },
    request: {
      headers: { Authorization: "Bearer [redacted]", "X-Test": "1" },
      body: { custom: true },
    },
    models: {
      keep: { name: "Keep", limit: { context: 100000, output: 4096 }, cost: { input: 1, output: 2 } },
      drop: { name: "Drop" },
    },
  }

  const values = customProviderFormValues(existing, "providers")
  expect(values.baseURL).toBe("https://api.example.test/v1")
  expect(values.apiKeyPresent).toBe(true)
  expect(values.headers.map((header) => header.key)).toEqual(["X-Test"])

  const patch = buildCustomProviderPatch({
    form: {
      providerID: "v2",
      name: "V2 Renamed",
      baseURL: "https://api.example.test/v2",
      apiKey: "sk-new",
      apiKeyPresent: true,
      models: [{ row: "r", id: "keep", originalID: "keep", name: "Keep Renamed", err: {} }],
      headers: [{ row: "h", key: "X-Test", value: "2", originalKey: "X-Test", err: {} }],
      err: {},
    },
    existing,
    sourceKey: "providers",
    disabledProviders: [],
    editingID: "v2",
  })

  expect(patch.patch).toEqual({
    providers: {
      v2: {
        name: "V2 Renamed",
        api: { url: "https://api.example.test/v2", settings: { apiKey: "sk-new" } },
        models: { keep: { name: "Keep Renamed" }, drop: null },
        request: {
          headers: { "X-Test": "2", Authorization: "Bearer sk-new" },
        },
      },
    },
  })
})

test("editing v2 with a redacted key left blank preserves the key and its Authorization header", () => {
  const existing = {
    name: "V2",
    api: {
      type: "aisdk",
      package: "@ai-sdk/openai-compatible",
      url: "https://api.example.test/v1",
      settings: { apiKey: "[redacted]" },
    },
    request: { headers: { Authorization: "[redacted]", "X-Test": "1" }, body: {} },
    models: { keep: { name: "Keep", limit: { context: 100000, output: 4096 } } },
  }
  const patch = buildCustomProviderPatch({
    form: {
      providerID: "v2",
      name: "V2",
      baseURL: "https://api.example.test/v1",
      apiKey: "",
      apiKeyPresent: true,
      models: [{ row: "r", id: "keep", originalID: "keep", name: "Keep", err: {} }],
      headers: [{ row: "h", key: "X-Test", value: "1", originalKey: "X-Test", err: {} }],
      err: {},
    },
    existing,
    sourceKey: "providers",
    disabledProviders: [],
    editingID: "v2",
  })
  const entry = providerPatch(patch.patch, "providers", "v2")
  expect(entry.api).toEqual({ url: "https://api.example.test/v1" })
  expect(entry.request).toEqual({ headers: { "X-Test": "1" } })
  expect(JSON.stringify(patch.patch)).not.toContain("[redacted]")
  expect(JSON.stringify(patch.patch)).not.toContain("apiKey")
  expect(JSON.stringify(patch.patch)).not.toContain("Authorization")
})

test("delete, enable/disable and inline credential patches use explicit null tombstones", () => {
  const config = { disabled_providers: ["p"], enabled_providers: ["q"] }
  const entry = { name: "P", options: { apiKey: "secret", headers: { Authorization: "Bearer x" } } }

  expect(buildCustomProviderDeletePatch("p", "provider", config)).toEqual({
    provider: { p: null },
    disabled_providers: [],
  })
  expect(buildCustomProviderDeletePatch("p", "providers", { providers: { p: entry } })).toEqual({
    providers: { p: null },
  })
  expect(isProviderDisabled("p", entry, config)).toBe(true)
  expect(buildProviderEnabledPatch("p", true, config, entry)).toEqual({
    disabled_providers: [],
    enabled_providers: ["q", "p"],
  })
  expect(buildProviderEnabledPatch("p", false, {})).toEqual({ disabled_providers: ["p"] })
  expect(inlineCredentialPatch("p", entry, "provider")).toEqual({
    provider: { p: { options: { apiKey: null, headers: { Authorization: null } } } },
  })
  expect(
    inlineCredentialPatch(
      "p",
      {
        api: { settings: { apiKey: "secret" } },
        request: { headers: { Authorization: "Bearer x" } },
      },
      "providers",
    ),
  ).toEqual({
    providers: { p: { api: { settings: { apiKey: null } }, request: { headers: { Authorization: null } } } },
  })
  expect(inlineCredentialPatch("p", { options: { baseURL: "x" } }, "provider")).toBeUndefined()
})

test("editing locks the provider ID to the original provider", () => {
  const output = validateCustomProvider({
    form: { ...form, providerID: "renamed" },
    t,
    disabledProviders: [],
    existingProviderIDs: new Set(["original"]),
    editingID: "original",
    existing: { npm: "@ai-sdk/openai-compatible", name: "Original", options: {}, models: {} },
  })
  expect(output.result?.providerID).toBe("original")
  expect(output.err.providerID).toBeUndefined()
})
