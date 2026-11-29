const DEFAULT_ERROR_PATTERN = /(error|failed|exception|fatal|traceback)/i

export type WatchOptions = {
  readonly pattern?: string
  readonly prompt?: string
  readonly interval?: number
}

/** undefined when a custom pattern does not compile, so the caller can reject it. */
export function errorPattern(options: WatchOptions) {
  if (!options.pattern) return DEFAULT_ERROR_PATTERN
  try {
    return new RegExp(options.pattern, "i")
  } catch {
    return undefined
  }
}

/** Unique error lines from complete log lines; capped so one burst cannot flood the session. */
export function matchErrors(lines: readonly string[], pattern: RegExp) {
  const seen = new Set<string>()
  const matches: string[] = []
  for (const line of lines) {
    if (!pattern.test(line)) continue
    const key = line.trim()
    if (seen.has(key)) continue
    seen.add(key)
    matches.push(key)
    if (matches.length >= 10) break
  }
  return matches
}

/**
 * Split appended text into complete lines plus the remainder that may still be growing;
 * only the complete lines are safe to match.
 */
export function completeLines(text: string) {
  const lines = text.split(/\r?\n/)
  const remainder = lines.pop() ?? ""
  return { lines: lines.filter((line) => line.trim().length > 0), remainder }
}

export function buildPrompt(file: string, matches: readonly string[], custom?: string) {
  const errors = matches.slice(0, 10).join("\n")
  if (custom?.trim()) return `${custom.trim()}\n\nErrors seen in ${file}:\n${errors}`
  return [
    `These errors just appeared in ${file}:`,
    "",
    errors,
    "",
    "Find the cause and fix it. Read the surrounding code before changing anything; verify the fix against the failing path.",
  ].join("\n")
}

/** One fix run at a time; a trigger inside the cooldown after a run is dropped, not queued. */
export function shouldTrigger(state: { running: boolean; lastRun: number }, now: number, cooldownMs = 30_000) {
  return !state.running && now - state.lastRun >= cooldownMs
}
