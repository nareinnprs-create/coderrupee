import { WebSearch, WebSearchTool } from "@coderrupee/core/tool/websearch"
import { InvalidRequestError, ServiceUnavailableError } from "@coderrupee/protocol/errors"
import { Effect } from "effect"
import { HttpClient } from "effect/http"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "../api"
import { response } from "../location"

const parseResults = (text: string): ReadonlyArray<WebSearch.Result> => {
  if (text === WebSearchTool.NO_RESULTS || !text.trim()) return []
  const results: WebSearch.Result[] = []
  const seen = new Set<string>()
  for (const match of text.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g)) {
    const title = match[1]
    const url = match[2]
    if (!title || !url || seen.has(url)) continue
    seen.add(url)
    results.push({ url, title, time: {} })
  }
  if (results.length > 0) return results
  return [{ url: "", content: text, time: {} }]
}

export const WebSearchHandler = HttpApiBuilder.group(Api, "server.websearch", (handlers) => {
  const providers: ReadonlyArray<WebSearch.Provider> = WebSearchTool.PROVIDERS.map((provider) => ({
    id: WebSearch.ID.make(provider.id),
    name: provider.name,
  }))
  return handlers
    .handle("websearch.providers", () => response(Effect.succeed(providers)))
    .handle("websearch.query", (ctx) =>
      response(
        Effect.gen(function* () {
          const requested = ctx.payload.providerID
          const provider = requested !== undefined && WebSearchTool.isProvider(requested) ? requested : undefined
          if (requested !== undefined && provider === undefined) {
            return yield* new InvalidRequestError({
              message: `Unknown web search provider: ${requested}`,
              field: "providerID",
            })
          }
          const http = yield* HttpClient.HttpClient
          const config = yield* WebSearchTool.ConfigService
          const result = yield* WebSearchTool.run(http, config, ctx.payload, {
            provider,
          }).pipe(
            Effect.mapError(
              () =>
                new ServiceUnavailableError({
                  message: "Web search is unavailable",
                  service: "websearch",
                }),
            ),
          )
          return new WebSearch.Response({
            providerID: WebSearch.ID.make(result.provider),
            results: parseResults(result.text),
          })
        }),
      ),
    )
})
