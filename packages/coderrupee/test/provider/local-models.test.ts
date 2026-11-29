import { describe, expect, test } from "bun:test"
import { LocalModels } from "@/provider/local-models"

describe("localModelProviders", () => {
  test("returns no entries when localModels is unset", () => {
    expect(LocalModels.localModelProviders({})).toEqual({})
    expect(LocalModels.localModelProviders({ localModels: {} })).toEqual({})
  })

  test("registers ollama with an OpenAI-compatible baseURL", () => {
    const entries = LocalModels.localModelProviders({ localModels: { ollama: { url: "http://localhost:11434" } } })
    expect(Object.keys(entries)).toEqual(["ollama"])
    expect(entries["ollama"]).toEqual({
      npm: "@ai-sdk/openai-compatible",
      name: "Ollama (local)",
      options: { baseURL: "http://localhost:11434/v1" },
    })
  })

  test("registers lmstudio and keeps an existing /v1 suffix", () => {
    const entries = LocalModels.localModelProviders({
      localModels: { lmstudio: { url: "http://127.0.0.1:1234/v1/" } },
    })
    expect(Object.keys(entries)).toEqual(["lmstudio"])
    expect(entries["lmstudio"]?.options?.baseURL).toBe("http://127.0.0.1:1234/v1")
  })

  test("registers both presets together", () => {
    const entries = LocalModels.localModelProviders({
      localModels: { ollama: { url: "http://localhost:11434" }, lmstudio: { url: "http://localhost:1234" } },
    })
    expect(Object.keys(entries).toSorted()).toEqual(["lmstudio", "ollama"])
  })

  test("is pure: the same config yields equal entries", () => {
    const config = { localModels: { ollama: { url: "http://localhost:11434" } } }
    expect(LocalModels.localModelProviders(config)).toEqual(LocalModels.localModelProviders(config))
  })
})

describe("discoverLocalModels", () => {
  test("maps server model ids to empty model entries", async () => {
    const server = Bun.serve({
      port: 0,
      fetch: () => Response.json({ data: [{ id: "llama3:8b" }, { id: "qwen2.5-coder" }] }),
    })
    try {
      const models = await LocalModels.discoverLocalModels(`http://localhost:${server.port}/v1`)
      expect(Object.keys(models).toSorted()).toEqual(["llama3:8b", "qwen2.5-coder"])
    } finally {
      server.stop(true)
    }
  })

  test("returns an empty map when the server is unreachable", async () => {
    const models = await LocalModels.discoverLocalModels("http://127.0.0.1:1/v1")
    expect(models).toEqual({})
  })
})
