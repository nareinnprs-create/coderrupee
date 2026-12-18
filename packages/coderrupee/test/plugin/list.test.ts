import { describe, expect, test } from "bun:test"
import { Effect } from "effect"
import { formatPluginList } from "../../src/cli/cmd/plug"
import { cliIt } from "../lib/cli-process"

describe("plugin list", () => {
  test("formats configured plugin specs", () => {
    expect(formatPluginList([])).toBe("No plugins configured")
    expect(formatPluginList(["acme@1.2.3", "file:///tmp/local.ts"])).toBe("- acme@1.2.3\n- file:///tmp/local.ts")
  })

  cliIt.live(
    "lists configured plugins instead of treating list as a module name",
    ({ coderrupee }) =>
      Effect.gen(function* () {
        const result = yield* coderrupee.spawn(["plugin", "list"], { timeoutMs: 120_000 })
        coderrupee.expectExit(result, 0, "plugin list")
        expect(result.stdout).toContain("No plugins configured")
      }),
    150_000,
  )
})
