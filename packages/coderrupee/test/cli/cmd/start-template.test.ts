import { describe, expect, test } from "bun:test"
import { Template } from "@/cli/cmd/start/template"

const templates: Template.Templates = {
  backend: {
    description: "Backend feature kickoff",
    agent: "build",
    model: "anthropic/claude-sonnet",
    stack: "Bun, Effect, Drizzle",
    budget: 5,
    verification: "bun typecheck && bun test",
  },
  bare: {},
  "dep-upgrade": {
    verification: "bun run verify",
  },
}

describe("template resolver", () => {
  test("returns undefined for an unknown template", () => {
    expect(Template.resolve(templates, "missing")).toBeUndefined()
  })

  test("carries agent, model and budget through", () => {
    const resolved = Template.resolve(templates, "backend")
    expect(resolved?.agent).toBe("build")
    expect(resolved?.model).toBe("anthropic/claude-sonnet")
    expect(resolved?.budget).toBe(5)
  })

  test("puts description, stack and verification gate in the kickoff prompt", () => {
    const prompt = Template.resolve(templates, "backend")!.prompt
    expect(prompt).toContain("Backend feature kickoff")
    expect(prompt).toContain("Stack: Bun, Effect, Drizzle")
    expect(prompt).toContain("run `bun typecheck && bun test`")
  })

  test("a template without optional fields still produces a prompt", () => {
    const resolved = Template.resolve(templates, "bare")
    expect(resolved?.prompt).toBe("Kickoff: bare")
    expect(resolved?.agent).toBeUndefined()
    expect(resolved?.budget).toBeUndefined()
  })

  test("dep-upgrade works as a built-in without config", () => {
    const resolved = Template.resolve({}, "dep-upgrade")!
    expect(resolved.prompt).toContain("bun outdated")
    expect(resolved.prompt).toContain("run `bun test`")
  })

  test("a config template overrides the built-in of the same name", () => {
    const resolved = Template.resolve(templates, "dep-upgrade")!
    expect(resolved.prompt).toContain("run `bun run verify`")
    expect(resolved.prompt).not.toContain("bun outdated")
  })
})

describe("template budget override", () => {
  test("builds a session budget config", () => {
    expect(Template.budgetConfig(12.5)).toEqual({ budget: { sessionMaxUsd: 12.5 } })
  })

  test("ignores missing or nonsensical budgets", () => {
    expect(Template.budgetConfig(undefined)).toBeUndefined()
    expect(Template.budgetConfig(0)).toBeUndefined()
    expect(Template.budgetConfig(-1)).toBeUndefined()
    expect(Template.budgetConfig(Number.NaN)).toBeUndefined()
  })
})
