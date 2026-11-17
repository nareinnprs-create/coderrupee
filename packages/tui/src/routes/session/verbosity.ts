export type Verbosity = "low" | "medium" | "high"

export const verbosityLevels = ["low", "medium", "high"] as const

export function cycleVerbosity(verbosity: Verbosity): Verbosity {
  const index = verbosityLevels.indexOf(verbosity)
  return verbosityLevels[(index + 1) % verbosityLevels.length]
}

// Low keeps only the assistant's text; tool and reasoning parts drop out entirely.
export function verbosityHidesPart(verbosity: Verbosity, type: string): boolean {
  return verbosity === "low" && type !== "text"
}

// High forces a detail toggle on for rendering regardless of its raw kv value.
export function effectiveToggle(verbosity: Verbosity, raw: boolean): boolean {
  return verbosity === "high" || raw
}
