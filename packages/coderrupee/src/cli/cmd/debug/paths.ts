import { Global } from "@coderrupee/core/global"
import { Database } from "@coderrupee/core/database/database"

export function debugPaths() {
  return { ...Global.Path, db: Database.path() }
}
