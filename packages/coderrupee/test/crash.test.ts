import { describe, expect, test } from "bun:test"
import { createReporter } from "@/crash"

const collector = () => {
  const reports: Array<{ kind: string; message: string }> = []
  return {
    reports,
    upload: async (report: { kind: string; message: string }) => {
      reports.push(report)
    },
  }
}

describe("sidecar crash reporter", () => {
  test("reports the same kind and message once per run", async () => {
    const sink = collector()
    const report = createReporter({ enabled: true, upload: sink.upload })

    await report("sidecar.uncaughtException", new Error("boom"))
    await report("sidecar.uncaughtException", new Error("boom"))

    expect(sink.reports).toHaveLength(1)
  })

  test("reports the same message under a different kind", async () => {
    const sink = collector()
    const report = createReporter({ enabled: true, upload: sink.upload })

    await report("sidecar.uncaughtException", new Error("boom"))
    await report("sidecar.unhandledRejection", new Error("boom"))

    expect(sink.reports.map((entry) => entry.kind)).toEqual([
      "sidecar.uncaughtException",
      "sidecar.unhandledRejection",
    ])
  })

  test("sends nothing when the user has not opted in", async () => {
    const sink = collector()
    const report = createReporter({ enabled: false, upload: sink.upload })

    await report("sidecar.uncaughtException", new Error("boom"))

    expect(sink.reports).toHaveLength(0)
  })
})
