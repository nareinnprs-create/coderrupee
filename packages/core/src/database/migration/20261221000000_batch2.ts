import { Effect } from "effect"
import type { DatabaseMigration } from "../migration"

export default {
  id: "20261221000000_batch2",
  up(tx) {
    return Effect.gen(function* () {
      yield* tx.run(`ALTER TABLE \`schedule\` ADD \`last_output\` text;`)
      yield* tx.run(`ALTER TABLE \`schedule\` ADD \`running\` integer DEFAULT 0 NOT NULL;`)
      yield* tx.run(`ALTER TABLE \`schedule\` ADD \`timeout\` integer;`)
      yield* tx.run(`ALTER TABLE \`schedule\` ADD \`expires_at\` integer;`)
      yield* tx.run(`ALTER TABLE \`schedule\` ADD \`audit\` text;`)
      yield* tx.run(`
        CREATE TABLE \`blob\` (
          \`id\` text PRIMARY KEY,
          \`hash\` text NOT NULL,
          \`mime\` text NOT NULL,
          \`bytes\` integer NOT NULL,
          \`name\` text,
          \`time_created\` integer NOT NULL,
          \`time_updated\` integer NOT NULL
        );
      `)
      yield* tx.run(`
        CREATE TABLE \`push_device_session\` (
          \`device_id\` text NOT NULL,
          \`session_id\` text NOT NULL,
          \`level\` text NOT NULL,
          \`until\` integer,
          \`time_updated\` integer NOT NULL
        );
      `)
      yield* tx.run(`
        CREATE TABLE \`push_device\` (
          \`id\` text PRIMARY KEY,
          \`platform\` text NOT NULL,
          \`token\` text,
          \`endpoint\` text,
          \`name\` text,
          \`time_created\` integer NOT NULL,
          \`time_updated\` integer NOT NULL
        );
      `)
      yield* tx.run(`
        CREATE TABLE \`push_session\` (
          \`session_id\` text PRIMARY KEY,
          \`level\` text NOT NULL,
          \`until\` integer,
          \`time_updated\` integer NOT NULL
        );
      `)
      yield* tx.run(`
        CREATE TABLE \`push_setting\` (
          \`id\` text PRIMARY KEY,
          \`paused\` integer DEFAULT 0 NOT NULL,
          \`until\` integer,
          \`time_updated\` integer NOT NULL
        );
      `)
      yield* tx.run(`
        CREATE TABLE \`env_secret\` (
          \`id\` text PRIMARY KEY,
          \`name\` text NOT NULL,
          \`scope\` text DEFAULT 'global' NOT NULL,
          \`project_id\` text,
          \`iv\` text NOT NULL,
          \`tag\` text NOT NULL,
          \`ciphertext\` text NOT NULL,
          \`bytes\` integer NOT NULL,
          \`time_created\` integer NOT NULL,
          \`time_updated\` integer NOT NULL
        );
      `)
      yield* tx.run(
        `CREATE UNIQUE INDEX \`env_secret_name_scope_project_idx\` ON \`env_secret\` (\`name\`,\`scope\`,\`project_id\`);`,
      )
    })
  },
} satisfies DatabaseMigration.Migration
