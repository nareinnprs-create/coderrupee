export type FileCoverage = {
  file: string
  linesFound: number
  linesHit: number
  /** Line coverage percentage, 0-100. */
  percent: number
  /** Zero-hit line numbers, when the report carries per-line data (lcov). */
  uncoveredLines?: number[]
}

export type Report = {
  source: "lcov" | "coverage-summary"
  files: FileCoverage[]
}

const round = (value: number) => Math.round(value * 100) / 100

/**
 * Parses an lcov.info report into per-file line coverage. Records without a
 * source file are ignored, and a file with no executable lines counts as fully
 * covered so it never shows up below a threshold.
 */
export function parseLcov(text: string): FileCoverage[] {
  const files: FileCoverage[] = []
  let file: string | undefined
  let hit = 0
  let found = 0
  let uncovered: number[] = []

  const flush = () => {
    if (!file) return
    files.push({
      file,
      linesFound: found,
      linesHit: hit,
      percent: found === 0 ? 100 : round((hit / found) * 100),
      uncoveredLines: uncovered.sort((a, b) => a - b),
    })
    file = undefined
    hit = 0
    found = 0
    uncovered = []
  }

  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("SF:")) {
      flush()
      file = line.slice(3).trim()
      continue
    }
    if (line === "end_of_record") {
      flush()
      continue
    }
    if (!file) continue
    if (line.startsWith("DA:")) {
      const [lineNumber, count] = line.slice(3).split(",")
      const number = Number.parseInt(lineNumber, 10)
      if (!Number.isFinite(number)) continue
      if (Number.parseInt(count, 10) === 0) uncovered.push(number)
      continue
    }
    if (line.startsWith("LF:")) {
      found = Number.parseInt(line.slice(3), 10) || 0
      continue
    }
    if (line.startsWith("LH:")) {
      hit = Number.parseInt(line.slice(3), 10) || 0
    }
  }
  flush()
  return files
}

/**
 * Parses an istanbul `coverage-summary.json` report. The `total` key is
 * skipped. These reports carry no per-line data, so `uncoveredLines` is absent.
 */
export function parseSummary(json: unknown): FileCoverage[] {
  if (typeof json !== "object" || json === null || Array.isArray(json)) return []
  return Object.entries(json).flatMap(([file, value]) => {
    if (file === "total" || typeof value !== "object" || value === null) return []
    const lines = "lines" in value ? value.lines : undefined
    if (typeof lines !== "object" || lines === null) return []
    const total = "total" in lines ? Number(lines.total) : 0
    const covered = "covered" in lines ? Number(lines.covered) : 0
    if (!Number.isFinite(total) || !Number.isFinite(covered)) return []
    return [
      {
        file,
        linesFound: total,
        linesHit: covered,
        percent: total === 0 ? 100 : round((covered / total) * 100),
      },
    ]
  })
}

/** Files whose line coverage is strictly below the threshold, lowest first. */
export function belowThreshold(files: FileCoverage[], threshold: number): FileCoverage[] {
  return files.filter((item) => item.percent < threshold).sort((a, b) => a.percent - b.percent)
}

/** Compresses sorted line numbers into ranges: [3,4,5,9] becomes "3-5, 9". */
export function formatLines(lines: number[]): string {
  return lines.reduce<string[]>((ranges, line, index) => {
    const previous = lines[index - 1]
    const last = ranges[ranges.length - 1]
    if (previous === line - 1 && last) {
      const start = last.includes("-") ? last.split("-")[0] : last
      ranges[ranges.length - 1] = `${start}-${line}`
      return ranges
    }
    ranges.push(String(line))
    return ranges
  }, []).join(", ")
}

export * as Coverage from "./coverage"
