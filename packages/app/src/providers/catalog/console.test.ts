import { expect, test } from "bun:test"
import { consoleCatalogLoaded, consoleProviderGroup, consoleProviderName } from "./console"

test("groups providers managed by the active Console workspace", () => {
  const direct = { id: "openai", integrationID: "openai", name: "Anomaly / OpenAI" }

  const group = consoleProviderGroup([
    { id: "opencode", integrationID: "coderrupee", name: "Anomaly / CoderRupee" },
    { id: "console-openai", integrationID: "coderrupee", name: "Anomaly / OpenAI" },
    { id: "console-google", integrationID: "coderrupee", name: "Anomaly / Google" },
    direct,
  ])

  expect(group).toBeDefined()

  if (!group) throw new Error("Expected Console provider group")
  expect(group.workspace).toBe("Anomaly")
  expect(group.providers.map((provider) => provider.id)).toEqual(["opencode", "console-openai", "console-google"])
  expect(consoleProviderName(group, group.providers[1].name)).toBe("OpenAI")
  expect(group.providers).not.toContain(direct)
})

test("accepts the coderrupee root id and the legacy OpenCode suffix", () => {
  const group = consoleProviderGroup([
    { id: "coderrupee", integrationID: "coderrupee", name: "Anomaly / OpenCode" },
    { id: "console-openai", integrationID: "coderrupee", name: "Anomaly / OpenAI" },
  ])

  expect(group?.root.id).toBe("coderrupee")
  expect(group?.workspace).toBe("Anomaly")
  expect(group?.providers.map((provider) => provider.id)).toEqual(["coderrupee", "console-openai"])
})

test("catalog loaded follows the Console integration id", () => {
  expect(consoleCatalogLoaded([{ id: "opencode", integrationID: "coderrupee", name: "CoderRupee" }])).toBe(false)
  expect(
    consoleCatalogLoaded([
      { id: "opencode", integrationID: "coderrupee", name: "Anomaly / CoderRupee" },
      { id: "console-openai", integrationID: "coderrupee", name: "Anomaly / OpenAI" },
    ]),
  ).toBe(true)
  expect(consoleCatalogLoaded([{ id: "console-openai", integrationID: "coderrupee", name: "OpenAI" }])).toBe(true)
})
