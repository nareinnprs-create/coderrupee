import { describe, expect, test } from "bun:test"
import { Effect } from "effect"
import { HttpClient, HttpClientResponse } from "effect/http"
import { WebSearchTool } from "@coderrupee/core/tool/websearch"

describe("websearch provider registry", () => {
  test("defines Exa, Firecrawl, Parallel, Perplexity, Tavily and Tinyfish", () => {
    expect(WebSearchTool.PROVIDERS.map((provider) => provider.id)).toEqual([
      "exa",
      "firecrawl",
      "parallel",
      "perplexity",
      "tavily",
      "tinyfish",
    ])
    for (const provider of WebSearchTool.PROVIDERS) {
      expect(provider.envKey.length).toBeGreaterThan(0)
      expect(provider.endpoint.startsWith("https://")).toBe(true)
    }
    expect(WebSearchTool.isProvider("firecrawl")).toBe(true)
    expect(WebSearchTool.isProvider("missing")).toBe(false)
  })

  test("looks up API keys from config and environment", () => {
    const original = process.env.TAVILY_API_KEY
    try {
      process.env.TAVILY_API_KEY = "env-tavily"
      expect(WebSearchTool.apiKeyFor("tavily")).toBe("env-tavily")
      expect(WebSearchTool.apiKeyFor("tavily", { tavilyApiKey: "config-tavily" })).toBe("config-tavily")
      delete process.env.TAVILY_API_KEY
      expect(WebSearchTool.apiKeyFor("tavily")).toBeUndefined()
    } finally {
      if (original === undefined) delete process.env.TAVILY_API_KEY
      else process.env.TAVILY_API_KEY = original
    }
  })

  test("runs a REST provider against an injected HTTP client", async () => {
    const seen: Array<{ url: string; body: unknown }> = []
    const http = HttpClient.make((request) =>
      Effect.gen(function* () {
        const body = request.body._tag === "Uint8Array" ? new TextDecoder().decode(request.body.body) : ""
        seen.push({ url: request.url, body: body ? JSON.parse(body) : undefined })
        const payload = JSON.stringify({
          results: [{ url: "https://example.com", title: "Example", content: "snippet" }],
        })
        return HttpClientResponse.fromWeb(request, new Response(payload, { status: 200 }))
      }),
    )
    const result = await Effect.runPromise(
      WebSearchTool.runRestProvider(
        http,
        "tavily",
        { query: "opencode" },
        "test-key",
      ),
    )
    expect(result).toContain("https://example.com")
    expect(seen[0]!.url).toContain("api.tavily.com/search")
    expect(seen[0]!.body).toMatchObject({ query: "opencode", api_key: "test-key" })
  })
})
