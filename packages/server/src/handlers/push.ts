import { PushService } from "@coderrupee/core/push"
import { ResourceNotFoundError } from "@coderrupee/protocol/errors"
import { DateTime, Effect } from "effect"
import { createHash } from "node:crypto"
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
      .handle("push.deviceRegisterUpstream", (ctx) =>
        push
          .register({
            id: ctx.params.deviceID,
            platform: ctx.payload.platform,
            name: ctx.payload.name,
            endpoint: ctx.payload.callbackURL,
            token: ctx.payload.publicKey,
            settings: ctx.payload.settings,
          })
          .pipe(
            Effect.as({
              data: {
                publicKey: createHash("sha256")
                  .update(`coderrupee-push:${ctx.params.deviceID}`)
                  .digest("hex"),
              },
            }),
          ),
      )
      .handle("push.deviceUpdate", (ctx) => {
        const payload = ctx.payload as {
          token?: string
          endpoint?: string
          name?: string
          platform?: "android" | "ios" | "web" | "desktop"
        }
        return push
          .updateDevice(ctx.params.deviceID, payload)
          .pipe(Effect.catchTag("Push.NotFoundError", deviceNotFound))
      })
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
          .pipe(
            Effect.catchTag("Push.NotFoundError", deviceNotFound),
            Effect.map((bell) => ({
              level: bell.level,
              ...(bell.until === undefined ? {} : { until: DateTime.toEpochMillis(bell.until) }),
            })),
          ),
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
      .handle("push.sessionSet", (ctx) =>
        push.setSession(ctx.params.sessionID, ctx.payload).pipe(
          Effect.map((bell) => ({
            level: bell.level,
            ...(bell.until === undefined ? {} : { until: DateTime.toEpochMillis(bell.until) }),
          })),
        ),
      )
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

