import type {
  IntegrationPrompt,
  IntegrationSelectPrompt,
  IntegrationTextPrompt,
} from "@coderrupee/client/promise"

/** The one prompt the form asks now; data that only one prompt kind has lives in its variant. */
export type ProviderFormStep =
  | {
      readonly kind: "select"
      readonly index: number
      readonly prompt: IntegrationSelectPrompt
      readonly selected: string
      readonly error: "required" | undefined
    }
  | {
      readonly kind: "text"
      readonly index: number
      readonly prompt: IntegrationTextPrompt
      readonly text: string
      readonly error: "required" | undefined
    }

/**
 * A method's prompts, asked one visible prompt at a time like the TUI, so `when` conditions see every earlier input.
 * Inputs are the string map the server's integration connect API expects.
 */
export type ProviderFormState =
  | {
      readonly status: "active"
      readonly prompts: readonly IntegrationPrompt[]
      readonly inputs: Record<string, string>
      readonly step: ProviderFormStep
    }
  | { readonly status: "completed"; readonly inputs: Record<string, string> }

export type ProviderActiveForm = Extract<ProviderFormState, { status: "active" }>

/** What the user does on the current prompt. */
export type ProviderFormInput =
  | { readonly type: "text.changed"; readonly value: string }
  | { readonly type: "select.changed"; readonly value: string }
  | { readonly type: "step.submitted" }

export type ProviderFormEvent = ProviderFormInput

export type ProviderFormEffect = never

export type ProviderFormTransition = {
  readonly state: ProviderFormState
  readonly effects: readonly ProviderFormEffect[]
}

/** The form's first visible prompt, or its inputs when every prompt is hidden or inactive. */
export function createProviderFormState(prompts: readonly IntegrationPrompt[] | undefined) {
  return advance(prompts ?? [], 0, {})
}

export function transitionProviderForm(state: ProviderActiveForm, event: ProviderFormEvent): ProviderFormTransition {
  const step = state.step

  if (step.kind === "select") {
    if (event.type === "select.changed") {
      if (event.value === step.selected) return unchanged(state)
      if (!step.prompt.options.some((option) => option.value === event.value)) return unchanged(state)

      return unchanged({ ...state, step: { ...step, selected: event.value, error: undefined } })
    }

    if (event.type !== "step.submitted") return unchanged(state)
    if (!step.selected) return unchanged({ ...state, step: { ...step, error: "required" } })

    return next(state, step.selected)
  }

  if (event.type === "text.changed") {
    if (event.value === step.text && step.error === undefined) return unchanged(state)

    return unchanged({ ...state, step: { ...step, text: event.value, error: undefined } })
  }

  if (event.type !== "step.submitted") return unchanged(state)
  const text = step.text.trim()

  if (!text) return unchanged({ ...state, step: { ...step, error: "required" } })

  return next(state, text)
}

export function selectProviderFormView(state: ProviderActiveForm) {
  const step = state.step

  if (step.kind === "select") {
    return {
      // Changes with every prompt, so each step mounts fresh inputs; never empty, so step 0 is not falsy.
      key: `${step.index}:${step.prompt.key}`,
      title: step.prompt.message,
      description: undefined,
      error: step.error,
      kind: step.kind,
      prompt: step.prompt,
      options: step.prompt.options,
      selected: step.selected,
      canContinue: step.selected !== "",
    }
  }

  return {
    key: `${step.index}:${step.prompt.key}`,
    title: step.prompt.message,
    description: undefined,
    error: step.error,
    kind: step.kind,
    prompt: step.prompt,
    placeholder: step.prompt.placeholder,
    text: step.text,
    canContinue: true,
  }
}

export type ProviderFormView = ReturnType<typeof selectProviderFormView>

// Records the prompt's input and moves to the next visible prompt that applies.
function next(state: ProviderActiveForm, value: string) {
  const inputs = { ...state.inputs, [state.step.prompt.key]: value }

  return unchanged(advance(state.prompts, state.step.index + 1, inputs))
}

function advance(prompts: readonly IntegrationPrompt[], index: number, inputs: Record<string, string>): ProviderFormState {
  const prompt = prompts.at(index)

  if (!prompt) return { status: "completed", inputs }

  if (!promptActive(prompt, inputs)) return advance(prompts, index + 1, inputs)

  if (prompt.type === "select")
    return {
      status: "active",
      prompts,
      inputs,
      step: {
        kind: "select",
        index,
        prompt,
        selected: prompt.options[0]?.value ?? "",
        error: undefined,
      },
    }

  return {
    status: "active",
    prompts,
    inputs,
    step: {
      kind: "text",
      index,
      prompt,
      text: "",
      error: undefined,
    },
  }
}

// Whether a prompt applies given the inputs so far; the TUI's rule.
function promptActive(prompt: IntegrationPrompt, inputs: Record<string, string>) {
  if (!prompt.when) return true
  const value = inputs[prompt.when.key]

  if (value === undefined) return false
  const hit = value === prompt.when.value

  return prompt.when.op === "eq" ? hit : !hit
}

function unchanged(state: ProviderFormState, effects: readonly ProviderFormEffect[] = []): ProviderFormTransition {
  return { state, effects }
}
