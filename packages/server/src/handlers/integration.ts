import { Integration } from "@coderrupee/core/integration"
import { Effect } from "effect"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import { Api } from "../api"
import { InvalidRequestError, ResourceNotFoundError } from "@coderrupee/protocol/errors"
import { response } from "../location"

const invalidRequest = (error: Integration.Error) => {
  switch (error._tag) {
    case "Integration.Authorization":
      return new InvalidRequestError({
        message: "Authentication failed",
        kind: "integration_authorization",
      })
    case "Integration.CodeRequired":
      return new InvalidRequestError({
        message: "Authorization code is required",
        kind: "integration_code_required",
      })
    case "Integration.NotFound":
      return new InvalidRequestError({
        message: `Integration not found: ${error.integrationID}`,
        kind: "integration_not_found",
      })
    case "Integration.MethodNotFound":
      return new InvalidRequestError({
        message: `Authentication method not found: ${error.integrationID}${
          error.methodID ? `/${error.methodID}` : error.methodType ? ` (${error.methodType})` : ""
        }`,
        kind: "integration_method_not_found",
      })
    case "Integration.AttemptNotFound":
      return new InvalidRequestError({
        message: `Authorization attempt not found: ${error.attemptID}`,
        kind: "integration_attempt_not_found",
      })
    case "Integration.AttemptCompleting":
      return new InvalidRequestError({
        message: `Authorization attempt already completing: ${error.attemptID}`,
        kind: "integration_attempt_completing",
      })
  }
}

const mapError = <A, R>(effect: Effect.Effect<A, Integration.Error, R>) =>
  effect.pipe(Effect.mapError(invalidRequest))

export const IntegrationHandler = HttpApiBuilder.group(Api, "server.integration", (handlers) =>
  Effect.gen(function* () {
    return handlers
      .handle(
        "integration.list",
        Effect.fn(function* () {
          const service = yield* Integration.Service
          return yield* response(service.list())
        }),
      )
      .handle(
        "integration.get",
        Effect.fn(function* (ctx) {
          const service = yield* Integration.Service
          const info = yield* service.get(ctx.params.integrationID)
          if (!info) {
            return yield* new ResourceNotFoundError({
              resource: "integration",
              id: ctx.params.integrationID,
              message: `Integration not found: ${ctx.params.integrationID}`,
            })
          }
          return yield* response(Effect.succeed(info))
        }),
      )
      .handle(
        "integration.connect.key",
        Effect.fn(function* (ctx) {
          const service = yield* Integration.Service
          yield* mapError(
            service.connection.key({
              integrationID: ctx.params.integrationID,
              key: ctx.payload.key,
              label: ctx.payload.label,
            }),
          )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "integration.connect.oauth",
        Effect.fn(function* (ctx) {
          const service = yield* Integration.Service
          return yield* response(
            mapError(
              service.connection.oauth({
                integrationID: ctx.params.integrationID,
                methodID: ctx.payload.methodID,
                inputs: ctx.payload.inputs,
                label: ctx.payload.label,
              }),
            ),
          )
        }),
      )
      .handle(
        "integration.attempt.status",
        Effect.fn(function* (ctx) {
          const service = yield* Integration.Service
          return yield* response(
            service.attempt.status(ctx.params.attemptID).pipe(
              Effect.mapError(
                (error) =>
                  new ResourceNotFoundError({
                    resource: "integration.attempt",
                    id: error.attemptID,
                    message: `Authorization attempt not found: ${error.attemptID}`,
                  }),
              ),
            ),
          )
        }),
      )
      .handle(
        "integration.attempt.complete",
        Effect.fn(function* (ctx) {
          const service = yield* Integration.Service
          yield* mapError(service.attempt.complete({ attemptID: ctx.params.attemptID, code: ctx.payload.code }))
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "integration.attempt.cancel",
        Effect.fn(function* (ctx) {
          const service = yield* Integration.Service
          yield* service.attempt.cancel(ctx.params.attemptID)
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "integration.connect.command",
        Effect.fn(function* (ctx) {
          const service = yield* Integration.Service
          return yield* response(
            mapError(
              service.connection.command({
                integrationID: ctx.params.integrationID,
                methodID: ctx.payload.methodID,
                label: ctx.payload.label,
              }),
            ),
          )
        }),
      )
      .handle(
        "integration.command.status",
        Effect.fn(function* (ctx) {
          const service = yield* Integration.Service
          return yield* response(
            service.command.status({
              integrationID: ctx.params.integrationID,
              attemptID: ctx.params.attemptID,
            }),
          )
        }),
      )
      .handle(
        "integration.command.cancel",
        Effect.fn(function* (ctx) {
          const service = yield* Integration.Service
          yield* service.command.cancel({
            integrationID: ctx.params.integrationID,
            attemptID: ctx.params.attemptID,
          })
          return HttpApiSchema.NoContent.make()
        }),
      )
  }),
)
