export * as Push from "./push.js"

import { Schema } from "effect"
import { define, inventory } from "./event.js"
import { ascending } from "./identifier.js"
import { DateTimeUtcFromMillis, optional, statics } from "./schema.js"
import { SessionID } from "./session-id.js"

export const DeviceID = Schema.String.check(Schema.isStartingWith("dev_")).pipe(
  Schema.brand("Push.DeviceID"),
  Schema.annotate({ identifier: "Push.DeviceID" }),
  statics((schema) => ({ create: () => schema.make("dev_" + ascending()) })),
)
export type DeviceID = typeof DeviceID.Type

export const Platform = Schema.Literals(["android", "ios", "web", "desktop"]).annotate({ identifier: "Push.Platform" })
export type Platform = typeof Platform.Type

export const UpstreamPlatform = Schema.Literals(["android", "ios"]).annotate({
  identifier: "Push.Platform",
})
export const Level = Schema.Literals(["all", "attention", "none"]).annotate({ identifier: "Push.Level" })
export type Level = typeof Level.Type
export const DeviceSettings = Schema.Struct({ default: Level }).annotate({
  identifier: "Push.DeviceSettings",
})
export const Bell = Schema.Struct({
  level: Level,
  until: optional(Schema.Number),
}).annotate({ identifier: "Push.Bell" })
export type Bell = typeof Bell.Type
export const UpstreamRegister = Schema.Struct({
  callbackURL: Schema.String,
  expiresAt: Schema.Number,
  publicKey: Schema.String,
  platform: UpstreamPlatform,
  name: Schema.String,
  settings: optional(DeviceSettings),
}).annotate({ identifier: "Push.Register" })
export const Registered = Schema.Struct({ publicKey: Schema.String }).annotate({
  identifier: "Push.Registered",
})
export const DevicePatch = Schema.Struct({
  paused: optional(Schema.Boolean),
  settings: optional(DeviceSettings),
}).annotate({ identifier: "Push.DevicePatch" })

export const Device = Schema.Struct({
  id: DeviceID,
  platform: Platform,
  token: optional(Schema.String),
  endpoint: optional(Schema.String),
  name: optional(Schema.String),
  time: Schema.Struct({ created: DateTimeUtcFromMillis, updated: DateTimeUtcFromMillis }),
}).annotate({ identifier: "Push.Device" })
export type Device = typeof Device.Type

export const RegisterInput = Schema.Struct({
  id: optional(DeviceID),
  platform: Platform,
  token: optional(Schema.String),
  endpoint: optional(Schema.String),
  callbackURL: optional(Schema.String),
  expiresAt: optional(Schema.Number),
  publicKey: optional(Schema.String),
  settings: optional(DeviceSettings),
  name: optional(Schema.String),
}).annotate({ identifier: "Push.RegisterInput" })
export type RegisterInput = typeof RegisterInput.Type

export const UpdateInput = Schema.Struct({
  token: optional(Schema.String),
  endpoint: optional(Schema.String),
  name: optional(Schema.String),
  platform: optional(Platform),
  paused: optional(Schema.Boolean),
  settings: optional(DeviceSettings),
}).annotate({ identifier: "Push.UpdateInput" })
export type UpdateInput = typeof UpdateInput.Type

export const BellLevel = Schema.Literals(["all", "attention", "none"]).annotate({ identifier: "Push.BellLevel" })
export type BellLevel = typeof BellLevel.Type

export const SessionBell = Schema.Struct({
  sessionID: SessionID,
  level: BellLevel,
  until: optional(DateTimeUtcFromMillis),
}).annotate({ identifier: "Push.SessionBell" })
export type SessionBell = typeof SessionBell.Type

export const Settings = Schema.Struct({
  paused: Schema.Boolean,
  until: optional(DateTimeUtcFromMillis),
}).annotate({ identifier: "Push.Settings" })
export type Settings = typeof Settings.Type

export const SettingsInput = Schema.Struct({
  paused: Schema.Boolean,
  until: optional(DateTimeUtcFromMillis),
}).annotate({ identifier: "Push.SettingsInput" })
export type SettingsInput = typeof SettingsInput.Type

export const State = Schema.Struct({
  devices: Schema.Array(Device),
  sessions: Schema.Array(SessionBell),
  settings: Settings,
}).annotate({ identifier: "Push.State" })
export type State = typeof State.Type

export const Delivery = Schema.Struct({
  deviceID: DeviceID,
  platform: Platform,
  title: Schema.String,
  body: optional(Schema.String),
  sessionID: optional(SessionID),
  data: optional(Schema.Record(Schema.String, Schema.Unknown)),
}).annotate({ identifier: "Push.Delivery" })
export type Delivery = typeof Delivery.Type

const Updated = define({ type: "experimental.push.updated", schema: {} })

export const Event = { Updated, Definitions: inventory(Updated) }
