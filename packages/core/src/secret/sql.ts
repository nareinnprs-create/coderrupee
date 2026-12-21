import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core"
import type { EnvSecret } from "@coderrupee/schema/secret"

export const EnvSecretTable = sqliteTable(
  "env_secret",
  {
    id: text().$type<EnvSecret.ID>().primaryKey(),
    name: text().$type<EnvSecret.Name>().notNull(),
    scope: text().$type<EnvSecret.Scope>().notNull().default("global"),
    project_id: text(),
    iv: text().notNull(),
    tag: text().notNull(),
    ciphertext: text().notNull(),
    bytes: integer().notNull(),
    time_created: integer().notNull(),
    time_updated: integer().notNull(),
  },
  (table) => [
    uniqueIndex("env_secret_name_scope_project_idx").on(table.name, table.scope, table.project_id),
  ],
)
