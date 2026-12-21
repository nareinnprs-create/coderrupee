import { Effect } from "effect"
import { Database } from "@coderrupee/core/database/database"
import { effectCmd } from "../effect-cmd"

export const MigrateCommand = effectCmd({
  command: "migrate",
  describe: "apply pending local database migrations",
  instance: false,
  handler: Effect.fn("Cli.migrate")(function* () {
    // Opening the database service applies pending SQL migrations.
    yield* Database.Service
    process.stdout.write("Migrations complete" + "\n")
  }),
})
