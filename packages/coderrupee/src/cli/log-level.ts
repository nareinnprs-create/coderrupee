export const LOG_LEVELS = ["all", "trace", "debug", "info", "warn", "warning", "error", "fatal", "none"] as const
export type LogLevel = (typeof LOG_LEVELS)[number]

export function normalizeLogLevel(value: string | undefined): LogLevel | undefined {
  const level = value?.trim().toLowerCase()
  return LOG_LEVELS.find((item) => item === level)
}

// Internal logging in core only knows DEBUG/INFO/WARN/ERROR. `none` is passed
// through for forward compatibility; older core falls back to INFO for it.
export function internalLogLevel(level: LogLevel) {
  switch (level) {
    case "all":
    case "trace":
    case "debug":
      return "DEBUG"
    case "info":
      return "INFO"
    case "warn":
    case "warning":
      return "WARN"
    case "error":
    case "fatal":
      return "ERROR"
    case "none":
      return "NONE"
  }
}
