import { expect, test } from "bun:test"
import type { IntegrationInfo } from "@coderrupee/client/promise"
import { isEnvironmentOnlyIntegration, providerPickerGroups } from "./picker"

const integration = (
  id: string,
  name: string,
  options: {
    methods?: IntegrationInfo["methods"]
    connections?: IntegrationInfo["connections"]
    metadata?: Record<string, unknown>
  } = {},
): IntegrationInfo =>
  ({
    id,
    name,
    methods: options.methods ?? [{ type: "key", label: "API key" }],
    connections: options.connections ?? [],
    ...(options.metadata ? { metadata: options.metadata } : {}),
  }) as IntegrationInfo

test("keeps opencode-go reachable on a first run without a credential", () => {
  const groups = providerPickerGroups(
    [integration("opencode-go", "CoderRupee Go"), integration("openai", "OpenAI")],
    "",
  )

  expect(groups.popular.map((row) => row.id)).toEqual(["opencode-go", "openai"])
  expect(groups.connected).toEqual([])
})

test("keeps environment-only integrations listed with the environment-only state", () => {
  const envOnly = integration("amazon-bedrock", "Amazon Bedrock", {
    methods: [{ type: "env", names: ["AWS_ACCESS_KEY_ID"] }],
  })
  const groups = providerPickerGroups([envOnly], "")

  expect(groups.all.map((row) => row.id)).toEqual(["amazon-bedrock"])
  expect(groups.services.map((row) => row.id)).toEqual(["amazon-bedrock"])
  expect(isEnvironmentOnlyIntegration(envOnly)).toBe(true)
  expect(isEnvironmentOnlyIntegration(integration("openai", "OpenAI"))).toBe(false)
})

test("still hides MCP servers and filters by id or name", () => {
  const mcp = integration("mcp-foo", "MCP Foo", { metadata: { source: "mcp" } })
  const anthropic = integration("anthropic", "Anthropic")
  const groups = providerPickerGroups([mcp, anthropic], "anth")

  expect(groups.all.map((row) => row.id)).toEqual(["anthropic"])
})
