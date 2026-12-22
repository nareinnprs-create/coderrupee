import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { Effect } from "effect"
import { Database } from "@coderrupee/core/database/database"

export async function tempDir(prefix = "coderrupee-migrate-") {
  return fs.mkdtemp(path.join(os.tmpdir(), prefix))
}

export async function initDatabase(file: string) {
  await fs.mkdir(path.dirname(file), { recursive: true })
  await Effect.runPromise(
    Effect.gen(function* () {
      yield* Database.Service
    }).pipe(Effect.provide(Database.layerFromPath(file))),
  )
}
