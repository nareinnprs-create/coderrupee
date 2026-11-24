import { describe, expect, test } from "bun:test"
import { resolve } from "../../src/session/verify"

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
