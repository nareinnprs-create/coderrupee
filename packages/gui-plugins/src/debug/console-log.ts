export type ConsoleLevel = "log" | "info" | "warn" | "error" | "debug"

export type ConsoleEntry = {
  readonly id: number
  readonly time: number
  readonly level: ConsoleLevel
  readonly text: string
}

export type ConsoleArg = string | number | boolean | bigint | symbol | null | undefined | Error | object

export const CONSOLE_LOG_LIMIT = 200

/** One line for a console call, keeping strings as written and rendering structured values as JSON. */
export function formatConsoleArgs(args: readonly ConsoleArg[]): string {
  return args
    .map((arg) => {
      if (typeof arg === "string") return arg
      if (arg instanceof Error) return `${arg.name}: ${arg.message}`

      if (typeof arg === "object" && arg !== null) {
        try {
          return JSON.stringify(arg) ?? "[unprintable object]"
        } catch {
          return "[unprintable object]"
        }
      }

      return String(arg)
    })
    .join(" ")
}

/** Appends one entry and drops the oldest past `limit`. Returns the same list when `entry` is already the newest. */
export function appendConsoleEntry(
  entries: readonly ConsoleEntry[],
  entry: ConsoleEntry,
  limit = CONSOLE_LOG_LIMIT,
): readonly ConsoleEntry[] {
  if (entries.some((item) => item.id === entry.id)) return entries

  const next = [...entries, entry]

  return next.length > limit ? next.slice(next.length - limit) : next
}

/**
 * Wraps a console-like target's methods so every call is also reported to `onEntry`. Returns a restore function that
 * only puts back methods this wrapper installed, so a reload cannot restore another instance's wrappers.
 */
export function captureConsole(
  target: {
    log: (...args: ConsoleArg[]) => void
    info: (...args: ConsoleArg[]) => void
    warn: (...args: ConsoleArg[]) => void
    error: (...args: ConsoleArg[]) => void
    debug: (...args: ConsoleArg[]) => void
  },
  onEntry: (level: ConsoleLevel, args: readonly ConsoleArg[]) => void,
): () => void {
  const levels: readonly ConsoleLevel[] = ["log", "info", "warn", "error", "debug"]
  const original = new Map<ConsoleLevel, (...args: ConsoleArg[]) => void>()
  const wrappers = new Map<ConsoleLevel, (...args: ConsoleArg[]) => void>()

  for (const level of levels) {
    const method = target[level]

    original.set(level, method)
    const wrapper = (...args: ConsoleArg[]) => {
      onEntry(level, args)
      method.apply(target, args)
    }

    wrappers.set(level, wrapper)
    target[level] = wrapper
  }

  return () => {
    for (const level of levels) {
      if (target[level] === wrappers.get(level)) {
        const method = original.get(level)

        if (method) target[level] = method
      }
    }
  }
}
