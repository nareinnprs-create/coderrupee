import { Effect } from "effect"
import type { DatabaseMigration } from "../migration"

export default {
  id: "20261220081500_session_permissions_viewed",
  up(tx) {
    return Effect.gen(function* () {
      yield* tx.run(`ALTER TABLE \`session\` ADD \`session_permissions\` text;`)
      yield* tx.run(`ALTER TABLE \`session\` ADD \`time_viewed\` integer;`)
    })
  },
} satisfies DatabaseMigration.Migration
