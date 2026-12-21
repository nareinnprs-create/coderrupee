import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core"
import type { Push } from "@coderrupee/schema/push"
import type { SessionID } from "@coderrupee/schema/session-id"

export const PushDeviceTable = sqliteTable("push_device", {
  id: text().$type<Push.DeviceID>().primaryKey(),
  platform: text().$type<Push.Platform>().notNull(),
  token: text(),
  endpoint: text(),
  name: text(),
  time_created: integer().notNull(),
  time_updated: integer().notNull(),
})

export const PushSessionTable = sqliteTable("push_session", {
  session_id: text().$type<SessionID>().primaryKey(),
  level: text().$type<Push.BellLevel>().notNull(),
  until: integer(),
  time_updated: integer().notNull(),
})

export const PushDeviceSessionTable = sqliteTable("push_device_session", {
  device_id: text().$type<Push.DeviceID>().notNull(),
  session_id: text().$type<SessionID>().notNull(),
  level: text().$type<Push.BellLevel>().notNull(),
  until: integer(),
  time_updated: integer().notNull(),
})

export const PushSettingTable = sqliteTable("push_setting", {
  id: text().primaryKey(),
  paused: integer().notNull().default(0),
  until: integer(),
  time_updated: integer().notNull(),
})
