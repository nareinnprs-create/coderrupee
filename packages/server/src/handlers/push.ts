import { PushService } from "@coderrupee/core/push"
import { ResourceNotFoundError } from "@coderrupee/protocol/errors"
import { DateTime, Effect } from "effect"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import { Api } from "../api"

const deviceNotFound = (error: { id: string }) =>
  Effect.fail(
    new ResourceNotFoundError({ resource: "push-device", id: error.id, message: `Push device not found: ${error.id}` }),
  )

export const PushHandler = HttpApiBuilder.group(Api, "server.push", (handlers) =>
  Effect.gen(function* () {
    const push = yield* PushService.Service
    return handlers
      .handle("push.get", () => push.state())
      .handle("push.deviceRegister", (ctx) => push.register(ctx.payload))
      .handle("push.deviceUpdate", (ctx) =>
        push.updateDevice(ctx.params.deviceID, ctx.payload).pipe(Effect.catchTag("Push.NotFoundError", deviceNotFound)),
      )
      .handle("push.deviceRemove", (ctx) =>
        push.removeDevice(ctx.params.deviceID).pipe(
          Effect.flatMap((removed) =>
            removed
              ? Effect.succeed(HttpApiSchema.NoContent.make())
              : Effect.fail(
                  new ResourceNotFoundError({
                    resource: "push-device",
                    id: ctx.params.deviceID,
                    message: `Push device not found: ${ctx.params.deviceID}`,
                  }),
                ),
          ),
        ),
      )
      .handle("push.deviceSessionSet", (ctx) =>
        push
          .setDeviceSession(ctx.params.deviceID, ctx.params.sessionID, ctx.payload)
          .pipe(Effect.catchTag("Push.NotFoundError", deviceNotFound)),
      )
      .handle("push.deviceSessionRemove", (ctx) =>
        push.removeDeviceSession(ctx.params.deviceID, ctx.params.sessionID).pipe(
          Effect.flatMap((removed) =>
            removed
              ? Effect.succeed(HttpApiSchema.NoContent.make())
              : Effect.fail(
                  new ResourceNotFoundError({
                    resource: "push-device-session",
                    id: `${ctx.params.deviceID}/${ctx.params.sessionID}`,
                    message: "Push device session override not found",
                  }),
                ),
          ),
        ),
      )
      .handle("push.sessionSet", (ctx) => push.setSession(ctx.params.sessionID, ctx.payload))
      .handle("push.sessionRemove", (ctx) =>
        push.removeSession(ctx.params.sessionID).pipe(Effect.as(HttpApiSchema.NoContent.make())),
      )
      .handle("push.settingsSet", (ctx) =>
        push.setSettings({
          paused: ctx.payload.paused,
          ...(ctx.payload.until === undefined ? {} : { until: DateTime.toEpochMillis(ctx.payload.until) }),
        }),
      )
  }),
)

