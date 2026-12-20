import { Effect, Schema } from "effect"
import { mkdir } from "node:fs/promises"
import path from "node:path"
import * as Tool from "./tool"

const Parameters = Schema.Struct({
  html: Schema.String.annotate({ description: "A complete, standalone HTML document (inline CSS and JS)." }),
  title: Schema.optional(Schema.String).annotate({ description: "A short name for the artifact." }),
  publish: Schema.optional(Schema.Boolean).annotate({
    description: "Also publish a public link at coderrupee.opraiz.com/a/<id>. Needs CODERRUPEE_SERVICE_TOKEN.",
  }),
})

const apiUrl = () => process.env.CODERRUPEE_API_URL ?? "https://coderrupee.opraiz.com"

/** One local preview server per process, serving `.coderrupee/artifacts` on a loopback port. */
let preview: number | undefined

function previewPort(root: string) {
  if (preview !== undefined) return preview

  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const parts = new URL(request.url).pathname.split("/").filter(Boolean)
      const file = path.join(root, ...parts)

      // Only files inside the artifacts directory are reachable.
      if (!file.startsWith(root + path.sep)) return new Response("Not found", { status: 404 })

      const body = Bun.file(file)
      if (!(await body.exists())) return new Response("Not found", { status: 404 })

      return new Response(body, { headers: { "content-type": "text/html; charset=utf-8" } })
    },
  })

  preview = server.port
  return preview
}

export const ArtifactTool = Tool.define(
  "artifact",
  Effect.succeed({
    description:
      "Publish a standalone HTML page (a report, a chart, a small UI) and get a link to it. It is written under .coderrupee/artifacts for a local preview and, with publish, uploaded so anyone with the link can open it.",
    parameters: Parameters,
    execute: (params: Schema.Schema.Type<typeof Parameters>) =>
      Effect.gen(function* () {
        const root = path.join(process.cwd(), ".coderrupee", "artifacts")
        const id = crypto.randomUUID()
        const file = path.join(root, id, "index.html")

        yield* Effect.promise(() => mkdir(path.dirname(file), { recursive: true }))
        yield* Effect.promise(() => Bun.write(file, params.html))

        const local = `http://127.0.0.1:${previewPort(root)}/${id}/index.html`
        const lines = [`Local preview: ${local}`]

        if (params.publish) {
          const token = process.env.CODERRUPEE_SERVICE_TOKEN

          if (!token) {
            lines.push("Publish skipped: CODERRUPEE_SERVICE_TOKEN is not set.")
          } else {
            const published = yield* Effect.promise(() =>
              fetch(`${apiUrl()}/api/artifacts`, {
                method: "POST",
                headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
                body: JSON.stringify({
                  html: params.html,
                  title: params.title ?? "Artifact",
                  owner: process.env.CODERRUPEE_OWNER ?? "unknown",
                }),
              }).then((response) => (response.ok ? response.json() : response.text())),
            )

            lines.push(
              typeof published === "object" && published && "url" in published
                ? `Public link: ${published.url}`
                : `Publish failed: ${String(published)}`,
            )
          }
        }

        return {
          title: params.title ?? "artifact",
          metadata: { id, local, published: params.publish ?? false },
          output: lines.join("\n"),
        }
      }),
  }),
)
