import { PermissionV1 } from "@coderrupee/core/v1/permission"
import { PermissionSaved } from "@coderrupee/core/permission/saved"
import { Permission } from "@/permission"
import { Effect } from "effect"
import { HttpApiBuilder, HttpApiError } from "effect/unstable/httpapi"
import { InstanceHttpApi } from "../api"
import { PermissionNotFoundError } from "../errors"

export const permissionHandlers = HttpApiBuilder.group(InstanceHttpApi, "permission", (handlers) =>
  Effect.gen(function* () {
    const svc = yield* Permission.Service
    const saved = yield* PermissionSaved.Service

    const list = Effect.fn("PermissionHttpApi.list")(function* () {
      return yield* svc.list()
    })

    const reply = Effect.fn("PermissionHttpApi.reply")(function* (ctx: {
      params: { requestID: PermissionV1.ID }
      payload: PermissionV1.ReplyBody
    }) {
      yield* svc
        .reply({
          requestID: ctx.params.requestID,
          reply: ctx.payload.reply,
          message: ctx.payload.message,
        })
        .pipe(
          Effect.catchTag("Permission.NotFoundError", (error) =>
            Effect.fail(
              new PermissionNotFoundError({
                requestID: String(error.requestID),
                message: `Permission request not found: ${error.requestID}`,
              }),
            ),
          ),
        )
      return true
    })

    const savedList = Effect.fn("PermissionHttpApi.savedList")(function* () {
      return yield* saved.list()
    })

    const savedAdd = Effect.fn("PermissionHttpApi.savedAdd")(function* (ctx: { payload: PermissionSaved.AddInput }) {
      yield* saved.add(ctx.payload)
      return true
    })

    const savedUpdate = Effect.fn("PermissionHttpApi.savedUpdate")(function* (ctx: {
      params: { id: PermissionSaved.ID }
      payload: PermissionSaved.UpdateInput
    }) {
      return yield* saved
        .update(ctx.payload)
        .pipe(
          Effect.catchTag("PermissionSaved.NotFoundError", () =>
            Effect.fail(new HttpApiError.NotFound({})),
          ),
          Effect.catchTag("PermissionSaved.ConflictError", () =>
            Effect.fail(new HttpApiError.Conflict({})),
          ),
        )
    })

    const savedRemove = Effect.fn("PermissionHttpApi.savedRemove")(function* (ctx: {
      params: { id: PermissionSaved.ID }
    }) {
      yield* (saved.remove as (id: PermissionSaved.ID) => Effect.Effect<void, PermissionSaved.NotFoundError>)(
        ctx.params.id as PermissionSaved.ID,
      ).pipe(
        Effect.catchTag("PermissionSaved.NotFoundError", () => Effect.fail(new HttpApiError.NotFound({}))),
      )
      return true
    })

    return handlers
      .handle("list", list)
      .handle("reply", reply)
      .handle("saved_list", savedList)
      .handle("saved_add", savedAdd)
      .handle("saved_update", savedUpdate)
      .handle("saved_remove", savedRemove)
  }),
)

