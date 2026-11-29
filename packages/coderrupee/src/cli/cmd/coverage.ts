import path from "path"
import { Effect } from "effect"
import { UI } from "../ui"
import { effectCmd, fail } from "../effect-cmd"
import { Coverage } from "@/coverage/coverage"

const CANDIDATES = ["coverage/lcov.info", "coverage/coverage-summary.json", "lcov.info", "coverage-summary.json"]

export const CoverageCommand = effectCmd({
  command: "coverage",
  describe: "list files below a line-coverage threshold from lcov.info or coverage-summary.json",
  instance: false,
  builder: (yargs) =>
    yargs
      .option("threshold", {
        type: "number",
        default: 80,
        describe: "line-coverage percentage below which a file is listed",
      })
      .option("uncovered", {
        type: "boolean",
        default: false,
        describe: "list uncovered line numbers (needs lcov.info)",
      }),
  handler: Effect.fn("Cli.coverage")(function* (args) {
    if (!Number.isFinite(args.threshold) || args.threshold < 0 || args.threshold > 100) {
      return yield* fail("--threshold must be a number between 0 and 100")
    }

    const found = yield* Effect.promise(async () => {
      for (const candidate of CANDIDATES) {
        if (await Bun.file(candidate).exists()) return candidate
      }
      return undefined
    })
    if (!found) return yield* fail(`No coverage report found. Looked for: ${CANDIDATES.join(", ")}`)

    const report = yield* Effect.promise(async (): Promise<Coverage.Report> =>
      found.endsWith(".json")
        ? { source: "coverage-summary", files: Coverage.parseSummary(await Bun.file(found).json()) }
        : { source: "lcov", files: Coverage.parseLcov(await Bun.file(found).text()) },
    )
    if (report.files.length === 0) return yield* fail(`No file coverage in ${found}`)

    const below = Coverage.belowThreshold(report.files, args.threshold)
    if (below.length === 0) {
      UI.println(`All ${report.files.length} file(s) are at or above ${args.threshold}% line coverage (${found})`)
      return
    }

    UI.println(`${below.length} of ${report.files.length} file(s) below ${args.threshold}% line coverage (${found})`)
    UI.println()
    for (const item of below) {
      const display = path.isAbsolute(item.file) ? path.relative(process.cwd(), item.file) || item.file : item.file
      UI.println(`  ${item.percent.toFixed(2).padStart(6)}%  ${item.linesHit}/${item.linesFound}  ${display}`)
      if (!args.uncovered) continue
      if (!item.uncoveredLines) {
        UI.println("             uncovered lines need lcov.info")
        continue
      }
      if (item.uncoveredLines.length > 0) UI.println(`             uncovered: ${Coverage.formatLines(item.uncoveredLines)}`)
    }

    return yield* fail(`${below.length} file(s) below ${args.threshold}% line coverage`)
  }),
})
