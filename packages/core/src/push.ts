export * as PushService from "./push"

import { and, asc, eq } from "drizzle-orm"
import { Context, DateTime, Effect, Layer, Schema } from "effect"
import { Push } from "@coderrupee/schema/push"
import { SessionID } from "@coderrupee/schema/session-id"
import { Database } from "./database/database"
import { EventV2 } from "./event"
import { makeGlobalNode } from "./effect/app-node"
import {
  PushDeviceSessionTable,
  PushDeviceTable,
  PushSessionTable,
  PushSettingTable,
} from "./push/sql"

export const DeviceID = Push.DeviceID
export type DeviceID = Push.DeviceID
export const State = Push.State
export type State = Push.State

export class NotFoundError extends Schema.TaggedError<NotFoundError>()("Push.NotFoundError", {
  id: Schema.String,
}) {}

export interface DispatchInput {
  readonly title: string
  readonly body?: string
  readonly sessionID?: SessionID
  readonly attention?: boolean
  readonly data?: Record<string, unknown>
}

export interface Interface {
  readonly state: () => Effect.Effect<State>
  readonly register: (input: Push.RegisterInput) => Effect.Effect<Push.Device>
  readonly updateDevice: (id: DeviceID, input: Push.UpdateInput) => Effect.Effect<Push.Device, NotFoundError>
  readonly removeDevice: (id: DeviceID) => Effect.Effect<boolean>
  readonly setSession: (sessionID: SessionID, input: { level: Push.BellLevel; until?: number }) => Effect.Effect<Push.SessionBell>
  readonly removeSession: (sessionID: SessionID) => Effect.Effect<boolean>
  readonly setDeviceSession: (
    deviceID: DeviceID,
    sessionID: SessionID,
    input: { level: Push.BellLevel; until?: number },
  ) => Effect.Effect<Push.SessionBell, NotFoundError>
  readonly removeDeviceSession: (deviceID: DeviceID, sessionID: SessionID) => Effect.Effect<boolean>
  readonly setSettings: (input: { paused: boolean; until?: number }) => Effect.Effect<Push.Settings>
  /** Local dispatch hook. External FCM/APNs/WebPush delivery is an external relay concern. */
  readonly dispatch: (input: DispatchInput) => Effect.Effect<Push.Delivery[]>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/v2/Push") {}

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const { db } = yield* Database.Service
    const events = yield* EventV2.Service

    const publish = () => events.publish(Push.Event.Updated, {}).pipe(Effect.ignore)

    const toDevice = (row: typeof PushDeviceTable.$inferSelect): Push.Device => ({
      id: row.id,
      platform: row.platform,
      ...(row.token === null ? {} : { token: row.token }),
      ...(row.endpoint === null ? {} : { endpoint: row.endpoint }),
      ...(row.name === null ? {} : { name: row.name }),
      time: {
        created: DateTime.makeUnsafe(row.time_created),
        updated: DateTime.makeUnsafe(row.time_updated),
      },
    })

    const settingsRow = () =>
      db.select().from(PushSettingTable).where(eq(PushSettingTable.id, "default")).get().pipe(Effect.orDie)

    const toSettings = (row: typeof PushSettingTable.$inferSelect | undefined): Push.Settings => ({
      paused: row?.paused === 1,
      ...(row?.until == null ? {} : { until: DateTime.makeUnsafe(row.until) }),
    })

    const state = Effect.fn("Push.state")(function* () {
      const [devices, sessions, setting] = yield* Effect.all([
        db.select().from(PushDeviceTable).orderBy(asc(PushDeviceTable.time_created), asc(PushDeviceTable.id)).all(),
        db.select().from(PushSessionTable).orderBy(asc(PushSessionTable.session_id)).all(),
        settingsRow(),
      ]).pipe(Effect.orDie)
      return {
        devices: devices.map(toDevice),
        sessions: sessions.map((row) => ({
          sessionID: row.session_id,
          level: row.level,
          ...(row.until == null ? {} : { until: DateTime.makeUnsafe(row.until) }),
        })),
        settings: toSettings(setting),
      }
    })

    const register = Effect.fn("Push.register")(function* (input: Push.RegisterInput) {
      const id = input.id ?? Push.DeviceID.create()
      const now = Date.now()
      const token = input.token ?? input.publicKey
      const endpoint = input.endpoint ?? input.callbackURL
      const existing = yield* db.select().from(PushDeviceTable).where(eq(PushDeviceTable.id, id)).get().pipe(Effect.orDie)
      if (existing) {
        yield* db
          .update(PushDeviceTable)
          .set({
            platform: input.platform,
            token: token ?? existing.token,
            endpoint: endpoint ?? existing.endpoint,
            name: input.name ?? existing.name,
            time_updated: now,
          })
          .where(eq(PushDeviceTable.id, id))
          .run()
          .pipe(Effect.orDie)
      } else {
        yield* db
          .insert(PushDeviceTable)
          .values({
            id,
            platform: input.platform,
            token: token ?? null,
            endpoint: endpoint ?? null,
            name: input.name ?? null,
            time_created: now,
            time_updated: now,
          })
          .run()
          .pipe(Effect.orDie)
      }
      yield* publish()
      const row = yield* db.select().from(PushDeviceTable).where(eq(PushDeviceTable.id, id)).get().pipe(Effect.orDie)
      return toDevice(row!)
    })

    const updateDevice = Effect.fn("Push.updateDevice")(function* (id: DeviceID, input: Push.UpdateInput) {
      const row = yield* db.select().from(PushDeviceTable).where(eq(PushDeviceTable.id, id)).get().pipe(Effect.orDie)
      if (!row) return yield* new NotFoundError({ id })
      yield* db
        .update(PushDeviceTable)
        .set({
          ...(input.platform === undefined ? {} : { platform: input.platform }),
          ...(input.token === undefined ? {} : { token: input.token }),
          ...(input.endpoint === undefined ? {} : { endpoint: input.endpoint }),
          ...(input.name === undefined ? {} : { name: input.name }),
          time_updated: Date.now(),
        })
        .where(eq(PushDeviceTable.id, id))
        .run()
        .pipe(Effect.orDie)
      yield* publish()
      return toDevice((yield* db.select().from(PushDeviceTable).where(eq(PushDeviceTable.id, id)).get().pipe(Effect.orDie))!)
    })

    const removeDevice = Effect.fn("Push.removeDevice")(function* (id: DeviceID) {
      const row = yield* db.select().from(PushDeviceTable).where(eq(PushDeviceTable.id, id)).get().pipe(Effect.orDie)
      if (!row) return false
      yield* db.delete(PushDeviceTable).where(eq(PushDeviceTable.id, id)).run().pipe(Effect.orDie)
      yield* db.delete(PushDeviceSessionTable).where(eq(PushDeviceSessionTable.device_id, id)).run().pipe(Effect.orDie)
      yield* publish()
      return true
    })

    const setSession = Effect.fn("Push.setSession")(function* (
      sessionID: SessionID,
      input: { level: Push.BellLevel; until?: number },
    ) {
      const now = Date.now()
      yield* db
        .insert(PushSessionTable)
        .values({ session_id: sessionID, level: input.level, until: input.until ?? null, time_updated: now })
        .onConflictDoUpdate({
          target: PushSessionTable.session_id,
          set: { level: input.level, until: input.until ?? null, time_updated: now },
        })
        .run()
        .pipe(Effect.orDie)
      yield* publish()
      return {
        sessionID,
        level: input.level,
        ...(input.until === undefined ? {} : { until: DateTime.makeUnsafe(input.until) }),
      }
    })

    const removeSession = Effect.fn("Push.removeSession")(function* (sessionID: SessionID) {
      const row = yield* db
        .select()
        .from(PushSessionTable)
        .where(eq(PushSessionTable.session_id, sessionID))
        .get()
        .pipe(Effect.orDie)
      if (!row) return false
      yield* db.delete(PushSessionTable).where(eq(PushSessionTable.session_id, sessionID)).run().pipe(Effect.orDie)
      yield* publish()
      return true
    })

    const setDeviceSession = Effect.fn("Push.setDeviceSession")(function* (
      deviceID: DeviceID,
      sessionID: SessionID,
      input: { level: Push.BellLevel; until?: number },
    ) {
      const device = yield* db.select().from(PushDeviceTable).where(eq(PushDeviceTable.id, deviceID)).get().pipe(Effect.orDie)
      if (!device) return yield* new NotFoundError({ id: deviceID })
      const now = Date.now()
      const existing = yield* db
        .select()
        .from(PushDeviceSessionTable)
        .where(and(eq(PushDeviceSessionTable.device_id, deviceID), eq(PushDeviceSessionTable.session_id, sessionID)))
        .get()
        .pipe(Effect.orDie)
      if (existing) {
        yield* db
          .update(PushDeviceSessionTable)
          .set({ level: input.level, until: input.until ?? null, time_updated: now })
          .where(and(eq(PushDeviceSessionTable.device_id, deviceID), eq(PushDeviceSessionTable.session_id, sessionID)))
          .run()
          .pipe(Effect.orDie)
      } else {
        yield* db
          .insert(PushDeviceSessionTable)
          .values({ device_id: deviceID, session_id: sessionID, level: input.level, until: input.until ?? null, time_updated: now })
          .run()
          .pipe(Effect.orDie)
      }
      yield* publish()
      return {
        sessionID,
        level: input.level,
        ...(input.until === undefined ? {} : { until: DateTime.makeUnsafe(input.until) }),
      }
    })

    const removeDeviceSession = Effect.fn("Push.removeDeviceSession")(function* (deviceID: DeviceID, sessionID: SessionID) {
      const existing = yield* db
        .select()
        .from(PushDeviceSessionTable)
        .where(and(eq(PushDeviceSessionTable.device_id, deviceID), eq(PushDeviceSessionTable.session_id, sessionID)))
        .get()
        .pipe(Effect.orDie)
      if (!existing) return false
      yield* db
        .delete(PushDeviceSessionTable)
        .where(and(eq(PushDeviceSessionTable.device_id, deviceID), eq(PushDeviceSessionTable.session_id, sessionID)))
        .run()
        .pipe(Effect.orDie)
      yield* publish()
      return true
    })

    const setSettings = Effect.fn("Push.setSettings")(function* (input: { paused: boolean; until?: number }) {
      const now = Date.now()
      yield* db
        .insert(PushSettingTable)
        .values({ id: "default", paused: input.paused ? 1 : 0, until: input.until ?? null, time_updated: now })
        .onConflictDoUpdate({
          target: PushSettingTable.id,
          set: { paused: input.paused ? 1 : 0, until: input.until ?? null, time_updated: now },
        })
        .run()
        .pipe(Effect.orDie)
      yield* publish()
      return { paused: input.paused, ...(input.until === undefined ? {} : { until: DateTime.makeUnsafe(input.until) }) }
    })

    const dispatch = Effect.fn("Push.dispatch")(function* (input: DispatchInput) {
      const now = Date.now()
      const setting = yield* settingsRow()
      if (setting?.paused === 1 && (setting.until == null || setting.until > now)) return []
      const devices = yield* db.select().from(PushDeviceTable).orderBy(asc(PushDeviceTable.id)).all().pipe(Effect.orDie)
      const overrides = input.sessionID
        ? yield* db
            .select()
            .from(PushDeviceSessionTable)
            .where(eq(PushDeviceSessionTable.session_id, input.sessionID))
            .all()
            .pipe(Effect.orDie)
        : []
      const sessionRow = input.sessionID
        ? yield* db
            .select()
            .from(PushSessionTable)
            .where(eq(PushSessionTable.session_id, input.sessionID))
            .get()
            .pipe(Effect.orDie)
        : undefined
      const delivers = (level: Push.BellLevel | undefined, until: number | null | undefined) => {
        if (!level || level === "none") return false
        if (until != null && until <= now) return false
        if (level === "attention" && input.attention !== true) return false
        return true
      }
      return devices.flatMap((device): Push.Delivery[] => {
        const override = overrides.find((item) => item.device_id === device.id)
        const level = override?.level ?? sessionRow?.level
        const until = override?.until ?? sessionRow?.until
        if (input.sessionID && !delivers(level, until)) return []
        return [
          {
            deviceID: device.id,
            platform: device.platform,
            title: input.title,
            ...(input.body === undefined ? {} : { body: input.body }),
            ...(input.sessionID === undefined ? {} : { sessionID: input.sessionID }),
            ...(input.data === undefined ? {} : { data: input.data }),
          },
        ]
      })
    })

    return Service.of({
      state,
      register,
      updateDevice,
      removeDevice,
      setSession,
      removeSession,
      setDeviceSession,
      removeDeviceSession,
      setSettings,
      dispatch,
    })
  }),
)

export const node = makeGlobalNode({ service: Service, layer, deps: [Database.node, EventV2.node] })
