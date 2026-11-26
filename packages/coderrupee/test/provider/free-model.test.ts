import { expect, test } from "bun:test"
import { Provider } from "../../src/provider/provider"

const provider = (overrides: {
  id?: string
  key?: string
  source?: string
  models?: Array<{ id: string; input?: number }>
}) => ({
  id: overrides.id ?? "coderrupee",
  key: overrides.key,
  source: (overrides.source ?? "custom") as "custom",
  models: Object.fromEntries(
    (overrides.models ?? [{ id: "free-model" }]).map((model) => [model.id, { id: model.id, cost: { input: model.input ?? 0 } }]),
  ),
})

test("auto resolves the first free hosted model when no key is configured", () => {
  const providers = {
    coderrupee: provider({ models: [{ id: "paid-model", input: 0.5 }, { id: "free-model" }] }),
    other: provider({ id: "other", models: [{ id: "also-free" }] }),
  }
  expect(Provider.resolveFreeModel("auto", providers)).toEqual(Provider.parseModel("coderrupee/free-model"))
})

test("auto falls through when the hosted provider has no free model", () => {
  const providers = { coderrupee: provider({ models: [{ id: "paid-model", input: 0.5 }] }) }
  expect(Provider.resolveFreeModel("auto", providers)).toBeUndefined()
})

test("auto is ignored once a provider key is configured", () => {
  const providers = { coderrupee: provider({ source: "api", key: "sk-test" }) }
  expect(Provider.resolveFreeModel("auto", providers)).toBeUndefined()
})

test("explicit preset resolves to the given provider/model", () => {
  expect(Provider.resolveFreeModel({ provider: "google", model: "gemini-flash-latest" }, {})).toEqual(
    Provider.parseModel("google/gemini-flash-latest"),
  )
})

test("unset preset resolves to nothing", () => {
  expect(Provider.resolveFreeModel(undefined, {})).toBeUndefined()
})
