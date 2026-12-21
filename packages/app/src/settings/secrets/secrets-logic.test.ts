import { expect, test } from "bun:test"
import { buildSecretInput, secretRows } from "./secrets-logic"

test("validates secret names, values and project IDs", () => {
  expect(buildSecretInput({ name: "TOKEN", value: "secret", scope: "global" })).toEqual({
    name: "TOKEN",
    value: "secret",
    scope: "global",
    projectID: undefined,
  })
  expect(buildSecretInput({ name: "bad name", value: "x", scope: "global" }).error).toBe("settings.secrets.error.name")
  expect(buildSecretInput({ name: "TOKEN", value: "", scope: "global" }).error).toBe("settings.secrets.error.value")
  expect(buildSecretInput({ name: "TOKEN", value: "x", scope: "project" }).error).toBe(
    "settings.secrets.error.directory",
  )
  expect(buildSecretInput({ name: "TOKEN", value: "x", scope: "project", projectID: " proj_1 " }).projectID).toBe(
    "proj_1",
  )
})

test("sorts secret rows by name without exposing values", () => {
  const rows = secretRows([
    { id: "sec_b", name: "B", scope: "global" },
    { id: "sec_a", name: "A", scope: "project", projectID: "proj_1" },
  ])

  expect(rows.map((row) => row.name)).toEqual(["A", "B"])
})
