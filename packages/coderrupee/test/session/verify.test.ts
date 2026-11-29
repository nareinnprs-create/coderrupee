import { describe, expect, test } from "bun:test"
import { resolve, runGate } from "../../src/session/verify"

describe("session.verify resolve", () => {
  test("is disabled without commands", () => {
    expect(resolve(undefined)).toBeUndefined()
    expect(resolve({})).toBeUndefined()
    expect(resolve({ commands: [] })).toBeUndefined()
    expect(resolve({ commands: ["   ", ""] })).toBeUndefined()
  })

  test("keeps the commands in order and trims them", () => {
    expect(resolve({ commands: [" bun typecheck", "bun test "] })).toMatchObject({
      commands: ["bun typecheck", "bun test"],
    })
  })

  test("defaults to blocking with a ten minute timeout", () => {
    expect(resolve({ commands: ["true"] })).toEqual({ commands: ["true"], timeoutMs: 600_000, action: "block" })
  })

  test("honours a valid timeout and warn mode, ignoring a nonsensical timeout", () => {
    expect(resolve({ commands: ["true"], timeoutMs: 1_000, action: "warn" })).toMatchObject({
      timeoutMs: 1_000,
      action: "warn",
    })
    expect(resolve({ commands: ["true"], timeoutMs: 0 })).toMatchObject({ timeoutMs: 600_000 })
    expect(resolve({ commands: ["true"], timeoutMs: Number.NaN })).toMatchObject({ timeoutMs: 600_000 })
  })
})

describe("session.verify runGate", () => {
  test("returns nothing when every command passes", async () => {
    const failures = await runGate({ commands: ["echo one", "echo two"], cwd: process.cwd(), timeoutMs: 20_000 })

    expect(failures).toEqual([])
  })

  test("reports the failing command with its output", async () => {
    const failures = await runGate({
      commands: ["echo fine", "echo boom && exit 3", "echo after"],
      cwd: process.cwd(),
      timeoutMs: 20_000,
    })

    expect(failures).toHaveLength(1)
    expect(failures[0]).toMatchObject({ command: "echo boom && exit 3", code: 3 })
    expect(failures[0]!.output).toContain("boom")
  })

  test("runs the rest when keepGoing is set", async () => {
    const failures = await runGate({
      commands: ["exit 1", "exit 2"],
      cwd: process.cwd(),
      timeoutMs: 20_000,
      keepGoing: true,
    })

    expect(failures.map((failure) => failure.code)).toEqual([1, 2])
  })
})