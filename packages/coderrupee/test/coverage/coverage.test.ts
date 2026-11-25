import { describe, expect, test } from "bun:test"
import { Coverage } from "@/coverage/coverage"

const lcov = [
  "TN:",
  "SF:/repo/src/a.ts",
  "FN:1,run",
  "DA:1,1",
  "DA:2,1",
  "DA:3,0",
  "DA:4,0",
  "LF:4",
  "LH:2",
  "end_of_record",
  "SF:/repo/src/b.ts",
  "DA:1,1",
  "LF:1",
  "LH:1",
  "end_of_record",
].join("\n")

describe("lcov parsing", () => {
  test("reads per-file line coverage and uncovered lines", () => {
    const files = Coverage.parseLcov(lcov)
    expect(files).toHaveLength(2)
    expect(files[0]).toEqual({
      file: "/repo/src/a.ts",
      linesFound: 4,
      linesHit: 2,
      percent: 50,
      uncoveredLines: [3, 4],
    })
    expect(files[1]?.percent).toBe(100)
  })

  test("treats a file with no executable lines as fully covered", () => {
    const files = Coverage.parseLcov(["SF:empty.ts", "LF:0", "LH:0", "end_of_record"].join("\n"))
    expect(files[0]?.percent).toBe(100)
    expect(files[0]?.uncoveredLines).toEqual([])
  })

  test("ignores records without a source file", () => {
    expect(Coverage.parseLcov("DA:1,0\nLF:1\nLH:0")).toEqual([])
  })
})

describe("coverage-summary parsing", () => {
  test("skips the total entry and reads line percentages", () => {
    const files = Coverage.parseSummary({
      total: { lines: { total: 10, covered: 9, pct: 90 } },
      "/repo/src/a.ts": { lines: { total: 4, covered: 1, pct: 25 } },
      "/repo/src/b.ts": { lines: { total: 0, covered: 0, pct: 100 } },
    })
    expect(files).toHaveLength(2)
    expect(files[0]).toEqual({ file: "/repo/src/a.ts", linesFound: 4, linesHit: 1, percent: 25 })
    expect(files[1]?.percent).toBe(100)
  })

  test("returns nothing for a non-object report", () => {
    expect(Coverage.parseSummary(null)).toEqual([])
    expect(Coverage.parseSummary("nope")).toEqual([])
  })
})

describe("threshold filtering", () => {
  test("lists files strictly below the threshold, lowest first", () => {
    const files = Coverage.parseLcov(lcov)
    expect(Coverage.belowThreshold(files, 80).map((item) => item.file)).toEqual(["/repo/src/a.ts"])
    expect(Coverage.belowThreshold(files, 50)).toEqual([])
  })
})

describe("line range formatting", () => {
  test("compresses consecutive lines", () => {
    expect(Coverage.formatLines([3, 4, 5, 9, 12, 13])).toBe("3-5, 9, 12-13")
  })

  test("returns an empty string for no lines", () => {
    expect(Coverage.formatLines([])).toBe("")
  })
})
