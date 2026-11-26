import { Effect, Schema } from "effect"
import { HttpClient, HttpClientRequest } from "effect/unstable/http"
import * as Tool from "./tool"
import DESCRIPTION from "./crawl.txt"
import { isAllowed } from "./web-policy"
import { convertHTMLToMarkdown } from "./webfetch"
import { Config } from "@/config/config"

const MAX_RESPONSE_SIZE = 5 * 1024 * 1024 // 5MB
const DEFAULT_TIMEOUT = 30 * 1000

export const Parameters = Schema.Struct({
  url: Schema.String.annotate({ description: "The URL of the page to crawl" }),
})

export const CrawlTool = Tool.define(
  "crawl",
  Effect.gen(function* () {
    const config = yield* Config.Service
    const http = HttpClient.filterStatusOk(yield* HttpClient.HttpClient)

    return {
      description: DESCRIPTION,
      parameters: Parameters,
      execute: (params: Schema.Schema.Type<typeof Parameters>, ctx: Tool.Context) =>
        Effect.gen(function* () {
          const url = params.url.split("#")[0]
          if (!url.startsWith("http://") && !url.startsWith("https://")) {
            throw new Error("URL must start with http:// or https://")
          }

          const policy = (yield* config.get()).webPolicy
          if (!isAllowed(url, policy)) {
            throw new Error(`URL is blocked by the project's webPolicy: ${url}`)
          }

          yield* ctx.ask({
            permission: "webfetch",
            patterns: [url],
            always: ["*"],
            metadata: { url },
          })

          const headers = {
            "User-Agent": "coderrupee",
            Accept: "text/html;q=1.0, text/plain;q=0.8, */*;q=0.1",
          }
          const response = yield* http
            .execute(HttpClientRequest.get(url).pipe(HttpClientRequest.setHeaders(headers)))
            .pipe(
              Effect.timeoutOrElse({
                duration: DEFAULT_TIMEOUT,
                orElse: () => Effect.die(new Error("Request timed out")),
              }),
            )

          const arrayBuffer = yield* response.arrayBuffer
          if (arrayBuffer.byteLength > MAX_RESPONSE_SIZE) {
            throw new Error("Response too large (exceeds 5MB limit)")
          }

          const contentType = response.headers["content-type"] ?? ""
          const body = new TextDecoder().decode(arrayBuffer)
          const markdown = contentType.includes("text/html") ? convertHTMLToMarkdown(body) : body
          return { title: url, output: markdown, metadata: {} }
        }).pipe(Effect.orDie),
    }
  }),
)
