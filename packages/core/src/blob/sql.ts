import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core"
import type { BlobStore } from "@coderrupee/schema/blob-store"

export const BlobTable = sqliteTable("blob", {
  id: text().$type<BlobStore.ID>().primaryKey(),
  hash: text().notNull(),
  mime: text().notNull(),
  bytes: integer().notNull(),
  name: text(),
  time_created: integer().notNull(),
  time_updated: integer().notNull(),
})
