import { describe, expect, test } from "bun:test"
import { ContextReport } from "@/session/context-report"

describe("context report", () => {
  const report = ContextReport.build(
    [
      { name: "base prompt", text: "a".repeat(400) },
      { name: "skills", text: "b".repeat(800) },
    ],
    [
      { name: "bash", description: "d".repeat(200), schemaText: "{}" },
      { name: "read", description: "e".repeat(400), schemaText: "f".repeat(400) },
    ],
    [
      { id: "msg_1", role: "user", parts: [{ type: "text", text: "g".repeat(160) }] },
      {
        id: "msg_2",
        role: "assistant",
        parts: [
          { type: "tool", text: "h".repeat(800) },
          { type: "text", text: "i".repeat(40) },
        ],
      },
    ],
  )

  test("estimates tokens at roughly 4 chars per token", () => {
    // 400 chars -> 100 tokens; 800 -> 200; 400 -> 100; 800 -> 200; 160+40+800 -> 250
    expect(report.sections.map((row) => row.name)).toEqual(["skills", "base prompt"])
    expect(report.sections.find((row) => row.name === "base prompt")?.tokens).toBe(100)
    expect(report.tools.map((row) => row.name)).toEqual(["read", "bash"])
    expect(report.tools.find((row) => row.name === "bash")?.tokens).toBe(51)
    expect(report.messages[1]?.tokens).toBe(210)
  })

  test("totals the rows", () => {
    const sum = (rows: readonly ContextReport.Row[]) => rows.reduce((total, row) => total + row.tokens, 0)
    expect(report.total).toBe(sum(report.sections) + sum(report.tools) + sum(report.messages))
  })

  test("renders grouped tables with a total line", () => {
    const text = ContextReport.render(report)
    expect(text).toContain("System prompt sections:")
    expect(text).toContain("Tool definitions:")
    expect(text).toContain("Messages:")
    expect(text).toContain("TOTAL (estimated)")
    expect(text).toContain("skills")
  })
})
