import { GlobalRegistrator } from "@happy-dom/global-registrator"
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { render } from "solid-js/web"
import type { JsonValue } from "@coderrupee/client/promise"
import {
  SessionInstructionsPanel,
  createSessionInstructionsApi,
  initialSessionInstructionsState,
  isJsonValue,
  isValidInstructionKey,
  parseInstructionValue,
  transitionSessionInstructions,
  validateInstructionSave,
  type SessionInstructionEntry,
  type SessionInstructionsClient,
} from "./session-instructions"

beforeAll(() => GlobalRegistrator.register())

afterAll(() => GlobalRegistrator.unregister())

function fakeClient(initial: SessionInstructionEntry[] = []) {
  let entries = [...initial]
  const calls: string[] = []
  const client: SessionInstructionsClient = {
    experimental: {
      session: {
        instructions: {
          entry: {
            list: async (input) => {
              calls.push(`list:${input.sessionID}`)
              return [...entries]
            },
            put: async (input) => {
              calls.push(`put:${input.sessionID}:${input.key}`)
              entries = [...entries.filter((entry) => entry.key !== input.key), { key: input.key, value: input.value }]
            },
            remove: async (input) => {
              calls.push(`remove:${input.sessionID}:${input.key}`)
              entries = entries.filter((entry) => entry.key !== input.key)
            },
          },
        },
      },
    },
  }

  return { client, calls, entries: () => entries }
}

describe("session instruction helpers", () => {
  test("validates keys and JSON values", () => {
    expect(isValidInstructionKey("review.mode-1")).toBe(true)
    expect(isValidInstructionKey("Bad Key")).toBe(false)
    expect(isValidInstructionKey("/leading")).toBe(false)
    expect(parseInstructionValue('{"mode":"strict"}')).toEqual({ ok: true, value: { mode: "strict" } })
    expect(parseInstructionValue("null")).toEqual({ ok: true, value: null })
    expect(parseInstructionValue("not json")).toEqual({ ok: false })
    expect(isJsonValue(Number.NaN)).toBe(false)
    expect(isJsonValue({ nested: [1, "two", true, null] })).toBe(true)
  })

  test("adapts the generated experimental client", async () => {
    const fake = fakeClient([{ key: "style", value: "concise" }])
    const api = createSessionInstructionsApi(fake.client)

    expect(await api.list("ses_1")).toEqual([{ key: "style", value: "concise" }])
    await api.put("ses_1", "review", { mode: "strict" })
    await api.remove("ses_1", "style")

    expect(fake.calls).toEqual(["list:ses_1", "put:ses_1:review", "remove:ses_1:style"])
    expect(fake.entries()).toEqual([{ key: "review", value: { mode: "strict" } }])
  })
})

describe("SessionInstructionsPanel state", () => {
  test("loads entries and drives add, edit and remove flows", () => {
    let state = initialSessionInstructionsState()
    expect(state.status).toBe("loading")

    state = transitionSessionInstructions(state, { type: "load.started" })
    state = transitionSessionInstructions(state, {
      type: "load.ready",
      entries: [{ key: "style", value: { mode: "concise" } }],
    })
    expect(state.status).toBe("ready")
    expect(state.entries).toEqual([{ key: "style", value: { mode: "concise" } }])

    state = transitionSessionInstructions(state, { type: "form.key", key: "review" })
    state = transitionSessionInstructions(state, { type: "form.value", value: '{"mode":"strict"}' })
    const draft = validateInstructionSave(state)
    expect(draft).toEqual({ ok: true, key: "review", value: { mode: "strict" } })
    if (!draft.ok) return

    state = transitionSessionInstructions(state, { type: "operation.started" })
    expect(state.busy).toBe(true)
    state = transitionSessionInstructions(state, { type: "form.reset" })
    expect(state.key).toBe("")
    expect(state.value).toBe("{}")
    state = transitionSessionInstructions(state, {
      type: "load.ready",
      entries: [...state.entries, { key: draft.key, value: draft.value }],
    })
    state = transitionSessionInstructions(state, { type: "operation.finished" })
    expect(state.busy).toBe(false)
    expect(state.entries.map((entry) => entry.key)).toEqual(["style", "review"])

    const style = state.entries[0]
    state = transitionSessionInstructions(state, { type: "form.edit", entry: style })
    expect(state.editing).toBe("style")
    expect(state.key).toBe("style")
    expect(state.value).toBe(JSON.stringify({ mode: "concise" }, null, 2))
    state = transitionSessionInstructions(state, { type: "form.value", value: '"verbose"' })
    expect(validateInstructionSave(state)).toEqual({ ok: true, key: "style", value: "verbose" })
    state = transitionSessionInstructions(state, { type: "form.reset" })
    expect(state.editing).toBeUndefined()

    state = transitionSessionInstructions(state, {
      type: "load.ready",
      entries: state.entries.filter((entry) => entry.key !== "review"),
    })
    expect(state.entries.map((entry) => entry.key)).toEqual(["style"])
  })

  test("validates form drafts and tolerates unavailable endpoints and failures", () => {
    let state = transitionSessionInstructions(initialSessionInstructionsState(), { type: "load.unavailable" })
    expect(state.status).toBe("unavailable")
    expect(state.entries).toEqual([])

    state = transitionSessionInstructions(state, { type: "load.started" })
    expect(state.status).toBe("loading")

    state = transitionSessionInstructions(state, { type: "form.key", key: "Bad Key" })
    state = transitionSessionInstructions(state, { type: "form.value", value: "{}" })
    expect(validateInstructionSave(state)).toEqual({ ok: false, error: "invalid-key" })

    state = transitionSessionInstructions(state, { type: "form.key", key: "review" })
    state = transitionSessionInstructions(state, { type: "form.value", value: "not json" })
    expect(validateInstructionSave(state)).toEqual({ ok: false, error: "invalid-value" })

    state = transitionSessionInstructions(state, { type: "form.error", error: "invalid" })
    expect(state.formError).toBe("invalid")
    state = transitionSessionInstructions(state, { type: "form.key", key: "next" })
    expect(state.formError).toBeUndefined()

    state = transitionSessionInstructions(state, { type: "operation.started" })
    state = transitionSessionInstructions(state, { type: "operation.failed", error: "failed" })
    expect(state.busy).toBe(false)
    expect(state.error).toBe("failed")
  })

  test("renders the panel shell and loading state", () => {
    const host = document.createElement("div")
    const dispose = render(() => <SessionInstructionsPanel sessionID="ses_1" />, host)

    try {
      expect(host.querySelector('[data-component="session-instructions"]')?.getAttribute("data-state")).toBe("loading")
      expect(host.querySelector('[data-slot="session-instructions-title"]')?.textContent).toBe("Session instructions")
      expect(host.querySelector('[data-slot="session-instructions-status"]')?.textContent).toBe(
        "Loading session instructions…",
      )
    } finally {
      dispose()
    }
  })

  test("exposes typed entries for a host adapter", () => {
    const entries: SessionInstructionEntry[] = [{ key: "style", value: { mode: "concise" } as JsonValue }]
    expect(entries[0]?.key).toBe("style")
  })
})
