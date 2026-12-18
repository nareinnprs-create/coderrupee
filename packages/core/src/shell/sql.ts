import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core"
import type { Shell } from "@coderrupee/schema/shell"
import * as DatabasePath from "../database/path"

export const ShellTable = sqliteTable(
  "shell",
  {
    id: text().$type<Shell.ID>().primaryKey(),
    directory: DatabasePath.absoluteColumn().notNull(),
    status: text().$type<Shell.Status>().notNull(),
    command: text().notNull(),
    cwd: DatabasePath.absoluteColumn().notNull(),
    shell: text().notNull(),
    file: DatabasePath.absoluteColumn().notNull(),
    pid: integer(),
    exit: integer(),
    signal: text(),
    metadata: text({ mode: "json" }).$type<Record<string, unknown>>().notNull(),
    time_started: integer().notNull(),
    time_completed: integer(),
  },
  (table) => [index("shell_directory_status_idx").on(table.directory, table.status)],
)
