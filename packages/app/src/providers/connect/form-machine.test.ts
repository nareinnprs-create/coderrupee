import { describe, expect, test } from "bun:test"
import type { IntegrationPrompt } from "@coderrupee/client/promise"
import {
  createProviderFormState,
  selectProviderFormView,
  transitionProviderForm,
  type ProviderActiveForm,
  type ProviderFormEvent,
  type ProviderFormState,
  type ProviderFormTransition,
} from "./form-machine"

function active(state: ProviderFormState) {
  if (state.status !== "active") throw new Error(`expected an active form, got ${state.status}`)

  return state
}

function replay(prompts: IntegrationPrompt[], events: ProviderFormEvent[]) {
  return events.reduce<ProviderFormTransition>((result, event) => transitionProviderForm(active(result.state), event), {
    state: createProviderFormState(prompts),
    effects: [],
  })
}

const view = (state: ProviderFormState) => selectProviderFormView(active(state))

const select = (key: string, options: string[], when?: IntegrationPrompt["when"]): IntegrationPrompt => ({
  type: "select",
  key,
  message: `Pick ${key}`,
  options: options.map((value) => ({ label: value.toUpperCase(), value, hint: `${value} hint` })),
  when,
})

const text = (key: string, when?: IntegrationPrompt["when"]): IntegrationPrompt => ({
  type: "text",
  key,
  message: `Enter ${key}`,
  placeholder: `${key} placeholder`,
  when,
})

describe("provider form machine", () => {
  test("asks prompts one at a time and collects string inputs", () => {
    const prompts = [select("region", ["eu", "us"]), text("endpoint")]

    const initial = createProviderFormState(prompts)
    expect(view(initial)).toMatchObject({
      kind: "select",
      key: "0:region",
      title: "Pick region",
      selected: "eu",
      canContinue: true,
    })

    const chosen = replay(prompts, [{ type: "select.changed", value: "us" }, { type: "step.submitted" }])
    expect(view(chosen.state)).toMatchObject({ kind: "text", key: "1:endpoint", placeholder: "endpoint placeholder" })

    const done = replay(
      prompts,
      [
        { type: "select.changed", value: "us" },
        { type: "step.submitted" },
        { type: "text.changed", value: " https://us.example " },
        { type: "step.submitted" },
      ],
    )
    expect(done.state).toEqual({ status: "completed", inputs: { region: "us", endpoint: "https://us.example" } })
  })

  test("an inactive prompt is skipped using the earlier input", () => {
    const prompts = [
      select("mode", ["fast", "slow"]),
      text("reason", { key: "mode", op: "eq", value: "slow" }),
      text("note", { key: "mode", op: "neq", value: "slow" }),
    ]

    const fast = replay(prompts, [{ type: "select.changed", value: "fast" }, { type: "step.submitted" }])
    expect(view(fast.state)).toMatchObject({ kind: "text", key: "2:note" })

    const slow = replay(prompts, [{ type: "select.changed", value: "slow" }, { type: "step.submitted" }])
    expect(view(slow.state)).toMatchObject({ kind: "text", key: "1:reason" })
  })

  test("a form with nothing to ask completes with its inputs", () => {
    expect(createProviderFormState(undefined)).toEqual({ status: "completed", inputs: {} })
    expect(
      createProviderFormState([text("hidden", { key: "missing", op: "eq", value: "yes" })]),
    ).toEqual({ status: "completed", inputs: {} })
  })

  test("text prompts require a value before they answer", () => {
    const prompts = [text("endpoint")]
    const empty = replay(prompts, [{ type: "step.submitted" }])

    expect(view(empty.state)).toMatchObject({ kind: "text", error: "required" })

    const typed = transitionProviderForm(active(empty.state), { type: "text.changed", value: "https://example.test" })
    expect(view(typed.state)).toMatchObject({ kind: "text", error: undefined, text: "https://example.test" })
  })

  test("select prompts accept only their declared options", () => {
    const prompts = [select("region", ["eu", "us"])]
    const form = active(createProviderFormState(prompts))

    expect(transitionProviderForm(form, { type: "select.changed", value: "mars" }).state).toBe(form)
    expect(view(transitionProviderForm(form, { type: "select.changed", value: "us" }).state)).toMatchObject({
      selected: "us",
    })
  })

  test("an inapplicable event returns the same state", () => {
    const form: ProviderActiveForm = active(createProviderFormState([text("name")]))

    expect(transitionProviderForm(form, { type: "select.changed", value: "x" }).state).toBe(form)
    expect(transitionProviderForm(form, { type: "text.changed", value: "" }).state).toBe(form)
  })
})
