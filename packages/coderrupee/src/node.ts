import { installCrashReporting } from "./crash"

// The desktop sidecar imports this module; install before any server work starts.
installCrashReporting({ exitOnCrash: true })

export { Config } from "@/config/config"
export { Server } from "./server/server"
export { bootstrap } from "./cli/bootstrap"
export { Database } from "@coderrupee/core/database/database"
