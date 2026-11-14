import { Effect, Schema } from "effect"
import { Provider } from "@/provider/provider"
import * as Tool from "./tool"

export const Parameters = Schema.Struct({
  filter: Schema.optional(Schema.String).annotate({
    description: "Only list models whose provider/model id or name contains this text (case-insensitive).",
  }),
})

export const ModelsTool = Tool.define(
  "models",
  Effect.gen(function* () {
    const provider = yield* Provider.Service
    return {
      description:
        "List the AI models available in this environment, as provider/model ids. Use these ids when configuring a subagent's model or wherever a model reference is required.",
      parameters: Parameters,
      execute: (params: Schema.Schema.Type<typeof Parameters>) =>
        Effect.gen(function* () {
          const providers = yield* provider.list()
          const filter = params.filter?.toLowerCase()
          const lines: string[] = []
          for (const [providerID, info] of Object.entries(providers).sort(([a], [b]) => a.localeCompare(b))) {
            for (const [modelID, model] of Object.entries(info.models).sort(([a], [b]) => a.localeCompare(b))) {
              const id = `${providerID}/${modelID}`
              if (filter && !id.toLowerCase().includes(filter) && !(model.name ?? "").toLowerCase().includes(filter))
                continue
              lines.push(`${id} — ${model.name ?? modelID}`)
            }
          }
          return {
            title: "models",
            metadata: { count: lines.length },
            output: lines.length > 0 ? lines.join("\n") : "No models match the filter.",
          }
        }),
    }
  }),
)
