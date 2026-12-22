import { Catalog } from "@coderrupee/core/catalog"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "../api"
import { response } from "../location"
import { redactModel } from "./redact"

export const ModelHandler = HttpApiBuilder.group(Api, "server.model", (handlers) =>
  Effect.gen(function* () {
    return handlers
      .handle(
        "model.list",
        Effect.fn(function* () {
          const catalog = yield* Catalog.Service
          return yield* response(Effect.map(catalog.model.available(), (models) => models.map(redactModel)))
        }),
      )
      .handle("model.default", () =>
        response(
          Effect.flatMap(Catalog.Service, (catalog) =>
            Effect.map(catalog.model.default(), (model) => (model ? redactModel(model) : null)),
          ),
        ),
      )
  }),
)
