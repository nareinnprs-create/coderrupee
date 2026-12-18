import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core"
import * as DatabasePath from "../database/path"
import type { ProjectSchema } from "../project/schema"
import { ProjectTable } from "../project/sql"

export const WorktreeTable = sqliteTable(
  "worktree",
  {
    project_id: text()
      .$type<ProjectSchema.ID>()
      .notNull()
      .references(() => ProjectTable.id, { onDelete: "cascade" }),
    directory: DatabasePath.absoluteColumn().notNull(),
    strategy: text(),
    time_created: integer()
      .notNull()
      .$default(() => Date.now()),
  },
  (table) => [primaryKey({ columns: [table.project_id, table.directory] })],
)
