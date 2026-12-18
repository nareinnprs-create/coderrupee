import { Effect } from "effect"
import type { DatabaseMigration } from "../migration"

const migration: DatabaseMigration.Migration = {
  id: "20261218000000_worktree_shell",
  up(tx) {
    return Effect.gen(function* () {
      yield* tx.run(`
        CREATE TABLE IF NOT EXISTS \`worktree\` (
          \`project_id\` text NOT NULL,
          \`directory\` text NOT NULL,
          \`strategy\` text,
          \`time_created\` integer NOT NULL,
          CONSTRAINT \`worktree_pk\` PRIMARY KEY(\`project_id\`, \`directory\`),
          CONSTRAINT \`fk_worktree_project_id_project_id_fk\` FOREIGN KEY (\`project_id\`) REFERENCES \`project\`(\`id\`) ON DELETE CASCADE
        );
      `)
      yield* tx.run(`
        INSERT OR IGNORE INTO \`worktree\` (\`project_id\`, \`directory\`, \`strategy\`, \`time_created\`)
        SELECT
          \`project_id\`,
          \`directory\`,
          CASE
            WHEN \`strategy\` = 'git_worktree' THEN 'git'
            WHEN \`strategy\` IS NOT NULL THEN \`strategy\`
            WHEN \`type\` = 'git_worktree' THEN 'git'
          END,
          \`time_created\`
        FROM \`project_directory\`;
      `)
      yield* tx.run(`
        CREATE TABLE IF NOT EXISTS \`shell\` (
          \`id\` text PRIMARY KEY,
          \`directory\` text NOT NULL,
          \`status\` text NOT NULL,
          \`command\` text NOT NULL,
          \`cwd\` text NOT NULL,
          \`shell\` text NOT NULL,
          \`file\` text NOT NULL,
          \`pid\` integer,
          \`exit\` integer,
          \`signal\` text,
          \`metadata\` text NOT NULL,
          \`time_started\` integer NOT NULL,
          \`time_completed\` integer
        );
      `)
      yield* tx.run(`CREATE INDEX IF NOT EXISTS \`shell_directory_status_idx\` ON \`shell\` (\`directory\`,\`status\`);`)
    })
  },
}

export default migration
