import { describe, expect, test } from "bun:test"
import type { AgentListOutput, ModelListOutput, Project, ProviderListOutput } from "@coderrupee/client/promise"
import { directoryKey, normalizeAgentList, normalizeProjectInfo, normalizeProviderList } from "./utils"

describe("normalizeAgentList", () => {
  test("adapts current agents to the app agent shape", () => {
    const agents: AgentListOutput["data"] = [
      {
        id: "build",
        name: "Build",
        mode: "primary",
        hidden: false,
        color: "primary",
        model: { id: "gpt-5", providerID: "openai", variant: "high" },
        request: { settings: { temperature: 0.2, topP: 0.9 }, headers: {}, body: {} },
        system: "Build software",
        permissions: [{ action: "read", resource: "*", effect: "allow" }],
      },
    ]

    const result = normalizeAgentList(agents)

    expect(result).toEqual([
      {
        name: "build",
        description: undefined,
        mode: "primary",
        hidden: false,
        temperature: 0.2,
        topP: 0.9,
        color: "primary",
        permission: [{ permission: "read", pattern: "*", action: "allow" }],
        model: { providerID: "openai", modelID: "gpt-5" },
        variant: "high",
        prompt: "Build software",
        options: { temperature: 0.2, topP: 0.9 },
        steps: undefined,
      },
    ])
  })
})

describe("normalizeProviderList", () => {
  test.each([
    [0, ""],
    [Date.UTC(2026, 8, 1), "2026-09-01"],
  ])("groups models with release time %p into the app catalog", (released, release_date) => {
    const providers = [
      {
        id: "openai",
        name: "OpenAI",
        api: { type: "aisdk", package: "@ai-sdk/openai", settings: { baseURL: "https://api.openai.com/v1" } },
        request: { headers: { "x-test": "1" }, body: {} },
      },
    ] as unknown as ProviderListOutput["data"]

    const models = [
      {
        id: "gpt-5",
        providerID: "openai",
        name: "GPT-5",
        family: "gpt",
        api: {
          id: "gpt-5-2026",
          type: "aisdk",
          package: "@ai-sdk/openai",
          url: "https://api.openai.com/v1",
          settings: { reasoningEffort: "high" },
        },
        capabilities: { tools: true, temperature: true, input: ["text", "image"], output: ["text"] },
        request: { headers: { "x-model": "1" }, body: {} },
        variants: [{ id: "high", headers: {}, body: { reasoning: "high" } }],
        experimental: { speed: { base: "gpt-5", id: "fast", faster: true } },
        time: { released },
        cost: [
          { input: 1, output: 2, cache: { read: 0.1, write: 0.2 } },
          {
            input: 2,
            output: 4,
            cache: { read: 0.2, write: 0.4 },
            tier: { type: "context", size: 200_000 },
          },
        ],
        status: "active",
        enabled: true,
        limit: { context: 128_000, output: 8_192 },
      },
      {
        id: "gpt-old",
        providerID: "openai",
        name: "GPT Old",
        api: { id: "gpt-old", type: "aisdk", package: "@ai-sdk/openai" },
        capabilities: { tools: false, input: ["text"], output: ["text"] },
        request: { headers: {}, body: {} },
        variants: [],
        time: { released: 0 },
        cost: [],
        status: "deprecated",
        enabled: true,
        limit: { context: 1, output: 1 },
      },
      {
        id: "gpt-disabled",
        providerID: "openai",
        name: "GPT Disabled",
        api: { id: "gpt-disabled", type: "aisdk", package: "@ai-sdk/openai" },
        capabilities: { tools: false, input: ["text"], output: ["text"] },
        request: { headers: {}, body: {} },
        variants: [],
        time: { released: 1 },
        cost: [],
        status: "active",
        enabled: false,
        limit: { context: 1, output: 1 },
      },
    ] as unknown as ModelListOutput["data"]

    const result = normalizeProviderList(providers, models)

    expect(result.connected).toEqual(["openai"])
    expect(result.default).toEqual({ openai: "gpt-5" })
    expect(result.all.get("openai")?.options).toEqual({ baseURL: "https://api.openai.com/v1" })
    expect(result.all.get("openai")?.models["gpt-old"]).toBeUndefined()
    expect(result.all.get("openai")?.models["gpt-disabled"]).toBeUndefined()
    expect(result.all.get("openai")?.models["gpt-5"]).toMatchObject({
      id: "gpt-5",
      providerID: "openai",
      family: "gpt",
      api: { id: "gpt-5-2026", url: "https://api.openai.com/v1", npm: "@ai-sdk/openai" },
      release_date,
      capabilities: { toolcall: true, attachment: true, reasoning: true, temperature: true },
      cost: {
        input: 1,
        output: 2,
        cache: { read: 0.1, write: 0.2 },
        tiers: [{ input: 2, output: 4, tier: { type: "context", size: 200_000 } }],
      },
      limit: { context: 128_000, output: 8_192 },
      options: { reasoningEffort: "high" },
      headers: { "x-model": "1" },
      variants: { high: { reasoning: "high" } },
      speed: { base: "gpt-5", id: "fast", faster: true },
    })
  })

  test.each([
    ["effort variant", [{ id: "low", headers: {}, body: {} }], undefined, true],
    ["toggle variant", [{ id: "none", headers: {}, body: {} }, { id: "thinking", headers: {}, body: {} }], undefined, true],
    ["reasoningField without variants", [], { reasoningField: "reasoning_content" }, true],
    ["no variants or reasoningField", [], undefined, false],
    ["disabled-only none variant", [{ id: "none", headers: {}, body: {} }], undefined, false],
  ] as const)("derives reasoning capability from %s", (_, variants, compatibility, expected) => {
    const providers = [
      {
        id: "opencode",
        integrationID: "coderrupee",
        name: "OpenCode",
        api: { type: "aisdk", package: "@coderrupee/ai/providers/openai-compatible" },
        request: { headers: {}, body: {} },
      },
    ] as unknown as ProviderListOutput["data"]

    const models = [
      {
        id: "model",
        providerID: "opencode",
        name: "Model",
        api: { id: "model", type: "aisdk", package: "@coderrupee/ai/providers/openai-compatible" },
        compatibility,
        capabilities: { tools: true, input: ["text"], output: ["text"] },
        request: { headers: {}, body: {} },
        variants: [...variants],
        time: { released: 1 },
        cost: [],
        status: "active",
        enabled: true,
        limit: { context: 128_000, output: 8_192 },
      },
    ] as unknown as ModelListOutput["data"]

    const result = normalizeProviderList(providers, models)

    expect(result.all.get("opencode")?.integrationID).toBe("coderrupee")
    expect(result.all.get("opencode")?.models.model?.capabilities.reasoning).toBe(expected)
  })
})

describe("normalizeProviderList metadata and default model", () => {
  test("preserves wire source, canonical, env and disabled metadata", () => {
    const providers = [
      {
        id: "ollama",
        name: "Ollama (local)",
        source: "config",
        env: [],
        api: { type: "aisdk", package: "@ai-sdk/openai-compatible", url: "http://localhost:11434/v1" },
        request: { headers: {}, body: {} },
      },
      {
        id: "console-openai",
        name: "Acme / OpenAI",
        source: "api",
        env: ["OPENAI_API_KEY"],
        canonical: "openai",
        integrationID: "coderrupee",
        api: { type: "aisdk", package: "@ai-sdk/openai-compatible" },
        request: { headers: {}, body: {} },
      },
      {
        id: "disabled-provider",
        name: "Disabled",
        disabled: true,
        api: { type: "aisdk", package: "@ai-sdk/openai-compatible" },
        request: { headers: {}, body: {} },
      },
    ] as unknown as ProviderListOutput["data"]

    const models = [
      {
        id: "llama",
        providerID: "ollama",
        name: "Llama",
        capabilities: { tools: true, input: ["text"], output: ["text"] },
        request: { headers: {}, body: {} },
        variants: [],
        time: { released: 1 },
        cost: [],
        status: "active",
        enabled: true,
        limit: { context: 1000, output: 100 },
      },
      {
        id: "m",
        providerID: "disabled-provider",
        name: "M",
        capabilities: { tools: true, input: ["text"], output: ["text"] },
        request: { headers: {}, body: {} },
        variants: [],
        time: { released: 1 },
        cost: [],
        status: "active",
        enabled: true,
        limit: { context: 1000, output: 100 },
      },
    ] as unknown as ModelListOutput["data"]

    const result = normalizeProviderList(providers, models)

    expect(result.all.get("ollama")).toMatchObject({ source: "config", env: [] })
    expect(result.all.get("console-openai")).toMatchObject({
      source: "api",
      canonical: "openai",
      integrationID: "coderrupee",
      env: ["OPENAI_API_KEY"],
    })
    expect(result.all.get("disabled-provider")?.disabled).toBe(true)
    expect(result.connected).not.toContain("disabled-provider")
  })

  test("uses the server default model and falls back to the first enabled model per provider", () => {
    const providers = [
      { id: "a", name: "A", api: { type: "aisdk", package: "x" }, request: { headers: {}, body: {} } },
      { id: "b", name: "B", api: { type: "aisdk", package: "x" }, request: { headers: {}, body: {} } },
    ] as unknown as ProviderListOutput["data"]
    const model = (providerID: string, id: string, enabled = true) =>
      ({
        id,
        providerID,
        name: id,
        capabilities: { tools: true, input: ["text"], output: ["text"] },
        request: { headers: {}, body: {} },
        variants: [],
        time: { released: 1 },
        cost: [],
        status: "active",
        enabled,
        limit: { context: 1000, output: 100 },
      }) as unknown as ModelListOutput["data"][number]
    const models = [
      model("a", "a-first", false),
      model("a", "a-enabled"),
      model("b", "b-first"),
      model("b", "b-second"),
    ] as unknown as ModelListOutput["data"]

    const result = normalizeProviderList(providers, models, { providerID: "b", id: "b-second" } as never)

    expect(result.defaultModel).toEqual({ providerID: "b", modelID: "b-second" })
    expect(result.default).toEqual({ a: "a-enabled", b: "b-second" })
  })
})

describe("normalizeProjectInfo", () => {
  test("keeps the project VCS backend", () => {
    const project: Project = {
      id: "prj",
      canonical: "/repo",
      time: { created: 1, updated: 1, active: 1 },
      sandboxes: [],
    }

    expect(normalizeProjectInfo({ ...project, vcs: "git" }).vcs).toBe("git")
    expect(normalizeProjectInfo({ ...project, vcs: "hg" }).vcs).toBe("hg")
    expect(normalizeProjectInfo(project).vcs).toBeUndefined()
  })
})

test.each([
  ["C:\\Repos\\sst\\opencode", "C:/Repos/sst/opencode"],
  ["C:/Repos/sst/opencode", "C:/Repos/sst/opencode"],
  ["/tmp/foo\\bar", "/tmp/foo\\bar"],
  ["C:/Repos/sst/opencode/", "C:/Repos/sst/opencode"],
  ["C:/", "C:/"],
  ["/", "/"],
])("directoryKey(%p) is %p", (input, expected) => {
  expect(String(directoryKey(input))).toBe(expected)
})
