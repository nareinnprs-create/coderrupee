import { describe, expect, test } from "bun:test"
import { MEMORY_LIMIT, memorySection } from "../../src/session/system"

describe("session.system memory", () => {
  test("is omitted when the file is empty or whitespace", () => {
    expect(memorySection("")).toBeUndefined()
    expect(memorySection("   \n\t\n")).toBeUndefined()
  })

  test("wraps the memory so the model can tell it from instructions", () => {
    expect(memorySection("Run the tests from the package directory.")).toBe(
      ["<project_memory>", "Run the tests from the package directory.", "</project_memory>"].join("\n"),
    )
  })

  test("keeps the newest lines when the file is longer than the cap", () => {
    const old = "x".repeat(MEMORY_LIMIT)
    const section = memorySection(`${old}\nlatest gotcha`, 100)

    expect(section).toContain("latest gotcha")
    expect(section!.length).toBeLessThan(MEMORY_LIMIT)
    expect(section!.startsWith("<project_memory>\n…\n")).toBe(true)
  })
})
