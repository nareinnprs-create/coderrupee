import { Push } from "@coderrupee/schema/push"
import { SessionID } from "@coderrupee/schema/session-id"
import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema, OpenApi } from "effect/http-api"
import { InvalidRequestError, ResourceNotFoundError } from "../errors"

const DeviceParams = { deviceID: Push.DeviceID }
const SessionParams = { sessionID: SessionID }
const BellInput = Schema.Struct({
  level: Push.BellLevel,
  until: Schema.optional(Schema.Number),
})

export const PushGroup = HttpApiGroup.make("server.push")
  .add(
    HttpApiEndpoint.get("push.get", "/api/experimental/push", {
      success: Push.State,
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "experimental.push.get",
        summary: "Get push registry",
        description: "Get locally registered push devices, per-session bell levels and notification settings.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("push.deviceRegister", "/api/experimental/push/device", {
      payload: Push.RegisterInput,
      success: Push.Device,
      error: InvalidRequestError,
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "experimental.push.device.register",
        summary: "Register push device",
        description: "Register a local android, ios, web or desktop push device record.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.put("push.deviceRegisterUpstream", "/api/experimental/push/device/:deviceID", {
      params: DeviceParams,
      payload: Push.UpstreamRegister,
      success: Schema.Struct({ data: Push.Registered }),
      error: InvalidRequestError,
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "experimental.push.device.registerUpstream",
        summary: "Register a phone",
        description:
          "Register or renew a phone's relay callback URL and public key, and answer with the server's public key for it.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.patch("push.deviceUpdate", "/api/experimental/push/device/:deviceID", {
      params: DeviceParams,
      payload: Push.UpdateInput,
      success: Push.Device,
      error: ResourceNotFoundError,
    }),
  )
  .add(
    HttpApiEndpoint.delete("push.deviceRemove", "/api/experimental/push/device/:deviceID", {
      params: DeviceParams,
      success: HttpApiSchema.NoContent,
      error: ResourceNotFoundError,
    }),
  )
  .add(
    HttpApiEndpoint.put("push.deviceSessionSet", "/api/experimental/push/device/:deviceID/session/:sessionID", {
      params: { ...DeviceParams, ...SessionParams },
      payload: BellInput,
      success: Push.Bell,
      error: ResourceNotFoundError,
    }),
  )
  .add(
    HttpApiEndpoint.delete("push.deviceSessionRemove", "/api/experimental/push/device/:deviceID/session/:sessionID", {
      params: { ...DeviceParams, ...SessionParams },
      success: HttpApiSchema.NoContent,
      error: ResourceNotFoundError,
    }),
  )
  .add(
    HttpApiEndpoint.put("push.sessionSet", "/api/experimental/push/session/:sessionID", {
      params: SessionParams,
      payload: BellInput,
      success: Push.Bell,
    }),
  )
  .add(
    HttpApiEndpoint.delete("push.sessionRemove", "/api/experimental/push/session/:sessionID", {
      params: SessionParams,
      success: HttpApiSchema.NoContent,
    }),
  )
  .add(
    HttpApiEndpoint.put("push.settingsSet", "/api/experimental/push/settings", {
      payload: Push.SettingsInput,
      success: Push.Settings,
    }),
  )
  .annotateMerge(
    OpenApi.annotations({
      title: "push",
      description: "Local push device registry and per-session bell settings.",
    }),
  )

