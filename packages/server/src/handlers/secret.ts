import { EnvSecret } from "@coderrupee/core/env-secret"
import { InvalidRequestError, ResourceNotFoundError } from "@coderrupee/protocol/errors"
import { Effect } from "effect"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import { Api } from "../api"

const notFound = (error: { id: string }) =>
  Effect.fail(new ResourceNotFoundError({ resource: "secret", id: error.id, message: `Secret not found: ${error.id}` }))

export const SecretHandler = HttpApiBuilder.group(Api, "server.secret", (handlers) =>
  Effect.gen(function* () {
    const secrets = yield* EnvSecret.Service
    const list = (query: { scope?: EnvSecret.Scope; projectID?: string }) =>
      secrets.list({
        ...(query.scope === undefined ? {} : { scope: query.scope }),
        ...(query.projectID === undefined ? {} : { projectID: query.projectID }),
      })
    const get = (secretID: EnvSecret.ID) =>
      secrets.get(secretID).pipe(Effect.catchTag("EnvSecret.NotFoundError", notFound))
    const set = (payload: EnvSecret.SetInput) =>
      secrets.set(payload).pipe(
        Effect.catchTag("EnvSecret.InvalidScopeError", (error) =>
          Effect.fail(new InvalidRequestError({ message: error.message, field: "projectID" })),
        ),
        Effect.catchDefect(() =>
          Effect.fail(new InvalidRequestError({ message: "Invalid environment secret name", field: "name" })),
        ),
      )
    const remove = (secretID: EnvSecret.ID) =>
      secrets.remove(secretID).pipe(
        Effect.flatMap((removed) =>
          removed
            ? Effect.succeed(HttpApiSchema.NoContent.make())
            : Effect.fail(
                new ResourceNotFoundError({
                  resource: "secret",
                  id: secretID,
                  message: `Secret not found: ${secretID}`,
                }),
              ),
        ),
      )
    return handlers
      .handle("secret.list", (ctx) => list(ctx.query))
      .handle("secret.get", (ctx) => get(ctx.params.secretID))
      .handle("secret.set", (ctx) => set(ctx.payload))
      .handle("secret.remove", (ctx) => remove(ctx.params.secretID))
      .handle("secret.experimentalList", (ctx) => list(ctx.query))
      .handle("secret.experimentalGet", (ctx) => get(ctx.params.secretID))
      .handle("secret.experimentalSet", (ctx) => set(ctx.payload))
      .handle("secret.experimentalRemove", (ctx) => remove(ctx.params.secretID))
      .handle("secret.experimentalRemoveByName", (ctx) =>
        Effect.gen(function* () {
          const entries = yield* list({
            scope: ctx.query.scope,
            ...(ctx.query.projectID === undefined ? {} : { projectID: ctx.query.projectID }),
          })
          const matched = entries.filter(
            (entry) =>
              entry.name === ctx.query.name &&
              entry.scope === ctx.query.scope &&
              (ctx.query.projectID === undefined || entry.projectID === ctx.query.projectID),
          )
          for (const entry of matched) {
            yield* secrets.remove(entry.id)
          }
          return HttpApiSchema.NoContent.make()
        }),
      )
  }),
)
