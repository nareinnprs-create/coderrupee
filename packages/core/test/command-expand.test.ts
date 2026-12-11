import { describe, expect, test } from "bun:test"
import { Effect } from "effect"
import { CommandV2 } from "../src/command"

const expand = (template: string, text: string, run: (command: string) => Promise<string> = async () => "OUT") =>
  Effect.runPromise(CommandV2.expand({ template, text, run }))

describe("command template expansion", () => {
  test("substitutes $ARGUMENTS verbatim", async () => {
    expect(await expand("Input: $ARGUMENTS", '"my file"')).toBe('Input: "my file"')
  })

  test("substitutes positional args and joins the rest into the last", async () => {
    expect(await expand("$1 + $2", "a b c")).toBe("a + b c")
  })

  test("appends arguments when the template has no placeholder", async () => {
    expect(await expand("Do it.", "focus")).toBe("Do it.\n\nfocus")
  })

  test("replaces shell blocks with their output in order", async () => {
    const seen: string[] = []
    const output = await expand("!`one`\n!`two`", "", async (command) => {
      seen.push(command)
      return command.toUpperCase()
    })
    expect(seen).toEqual(["one", "two"])
    expect(output).toBe("ONE\nTWO")
  })
})
