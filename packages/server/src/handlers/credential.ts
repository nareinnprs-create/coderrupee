import { Credential } from "@coderrupee/core/credential"
import { Integration } from "@coderrupee/core/integration"
import { ConflictError, InvalidRequestError, ResourceNotFoundError } from "@coderrupee/protocol/errors"
import { Credential as CredentialSchema } from "@coderrupee/protocol/schema"
import { Effect } from "effect"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import { Api } from "../api"

const redactValue = (value: CredentialSchema.Value): CredentialSchema.Value => {
  if (value.type === "key") return { ...value, key: "[redacted]" }
  return { ...value, access: "[redacted]", refresh: "[redacted]" }
}

const toEntry = (info: Credential.Info): CredentialSchema.Entry => ({
  id: info.id,
  integrationID: info.integrationID,
  label: info.label,
  active: info.active,
  value: redactValue(info.value),
})

export const CredentialHandler = HttpApiBuilder.group(Api, "server.credential", (handlers) =>
  Effect.gen(function* () {
    const credentials = yield* Credential.Service
    return handlers
      .handle("credential.list", () =>
        Effect.gen(function* () {
          return { data: (yield* credentials.all()).map(toEntry) }
        }),
      )
      .handle("credential.create", (ctx) =>
        Effect.gen(function* () {
          if (ctx.payload.id) {
            const existing = yield* credentials.get(ctx.payload.id)
            if (existing) {
              return yield* new ConflictError({
                message: `Credential already exists: ${ctx.payload.id}`,
                resource: ctx.payload.id,
              })
            }
          }
          const created = yield* credentials.create({
            ...(ctx.payload.id === undefined ? {} : { id: ctx.payload.id }),
            integrationID: ctx.payload.integrationID,
            value: ctx.payload.value,
            ...(ctx.payload.label === undefined ? {} : { label: ctx.payload.label }),
            ...(ctx.payload.activate === undefined ? {} : { activate: ctx.payload.activate }),
          })
          return { data: toEntry(created) }
        }),
      )
      .handle("credential.activate", (ctx) =>
        Effect.gen(function* () {
          const activated = yield* credentials.activate(ctx.params.credentialID)
          if (!activated) {
            return yield* new ResourceNotFoundError({
              resource: "credential",
              id: ctx.params.credentialID,
              message: `Credential not found: ${ctx.params.credentialID}`,
            })
          }
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "credential.update",
        Effect.fn(function* (ctx) {
          yield* (yield* Integration.Service).connection.update(ctx.params.credentialID, { label: ctx.payload.label })
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "credential.remove",
        Effect.fn(function* (ctx) {
          yield* (yield* Integration.Service).connection.remove(ctx.params.credentialID)
          return HttpApiSchema.NoContent.make()
        }),
      )
  }),
)
