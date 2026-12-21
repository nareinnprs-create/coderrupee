import type { JsonValue } from "@coderrupee/client/promise"
import { For, Show, createComputed, on, onMount, untrack, type JSX } from "solid-js"
import { createStore } from "solid-js/store"
import { useI18n } from "@coderrupee/ui/context/i18n"

export type SessionInstructionEntry = {
  readonly key: string
  readonly value: JsonValue
}

export type SessionInstructionsApi = {
  readonly list: (sessionID: string) => Promise<readonly SessionInstructionEntry[]>
  readonly put: (sessionID: string, key: string, value: JsonValue) => Promise<void>
  readonly remove: (sessionID: string, key: string) => Promise<void>
}

/** Structural subset of the generated promise client used by the instructions entry endpoints. */
export type SessionInstructionsClient = {
  readonly experimental: {
    readonly session: {
      readonly instructions: {
        readonly entry: {
          readonly list: (input: {
            readonly sessionID: string
          }) => Promise<readonly SessionInstructionEntry[]>
          readonly put: (input: {
            readonly sessionID: string
            readonly key: string
            readonly value: JsonValue
          }) => Promise<unknown>
          readonly remove: (input: {
            readonly sessionID: string
            readonly key: string
          }) => Promise<unknown>
        }
      }
    }
  }
}

/** Adapts the generated experimental instructions client to the panel's callback surface. */
export function createSessionInstructionsApi(client: SessionInstructionsClient): SessionInstructionsApi {
  return {
    list: (sessionID) => client.experimental.session.instructions.entry.list({ sessionID }),
    put: async (sessionID, key, value) => {
      await client.experimental.session.instructions.entry.put({ sessionID, key, value })
    },
    remove: async (sessionID, key) => {
      await client.experimental.session.instructions.entry.remove({ sessionID, key })
    },
  }
}

/** Entry keys are slash-free lowercase identifiers matching InstructionEntry.Key. */
export function isValidInstructionKey(key: string) {
  return /^[a-z0-9][a-z0-9._-]*$/.test(key)
}

function objectRecord(value: unknown): Readonly<Record<string, unknown>> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined

  return Object.fromEntries(Object.entries(value))
}

export function isJsonValue(value: unknown): value is JsonValue {
  if (value === null || typeof value === "string" || typeof value === "boolean") return true
  if (typeof value === "number") return Number.isFinite(value)
  if (Array.isArray(value)) return value.every(isJsonValue)
  const record = objectRecord(value)

  return !!record && Object.values(record).every(isJsonValue)
}

export function parseInstructionValue(text: string): { ok: true; value: JsonValue } | { ok: false } {
  try {
    const value: unknown = JSON.parse(text)

    return isJsonValue(value) ? { ok: true, value } : { ok: false }
  } catch {
    return { ok: false }
  }
}

export type SessionInstructionsState = {
  entries: SessionInstructionEntry[]
  status: "loading" | "ready" | "unavailable"
  busy: boolean
  error?: string
  editing?: string
  key: string
  value: string
  formError?: string
}

export type SessionInstructionsEvent =
  | { type: "load.started" }
  | { type: "load.ready"; entries: readonly SessionInstructionEntry[] }
  | { type: "load.unavailable" }
  | { type: "form.key"; key: string }
  | { type: "form.value"; value: string }
  | { type: "form.edit"; entry: SessionInstructionEntry }
  | { type: "form.reset" }
  | { type: "form.error"; error: string }
  | { type: "operation.started" }
  | { type: "operation.failed"; error: string }
  | { type: "operation.finished" }

export function initialSessionInstructionsState(): SessionInstructionsState {
  return { entries: [], status: "loading", busy: false, key: "", value: "{}" }
}

export function transitionSessionInstructions(
  state: SessionInstructionsState,
  event: SessionInstructionsEvent,
): SessionInstructionsState {
  if (event.type === "load.started") return { ...state, status: "loading", error: undefined }
  if (event.type === "load.ready") return { ...state, entries: [...event.entries], status: "ready", error: undefined }
  if (event.type === "load.unavailable")
    return { ...state, entries: [], status: "unavailable", busy: false, error: undefined }
  if (event.type === "form.key") return { ...state, key: event.key, formError: undefined }
  if (event.type === "form.value") return { ...state, value: event.value, formError: undefined }
  if (event.type === "form.edit")
    return {
      ...state,
      editing: event.entry.key,
      key: event.entry.key,
      value: JSON.stringify(event.entry.value, null, 2),
      formError: undefined,
      error: undefined,
    }
  if (event.type === "form.reset")
    return { ...state, editing: undefined, key: "", value: "{}", formError: undefined, error: undefined }
  if (event.type === "form.error") return { ...state, formError: event.error }
  if (event.type === "operation.started") return { ...state, busy: true, error: undefined }
  if (event.type === "operation.failed") return { ...state, busy: false, error: event.error }
  if (event.type === "operation.finished") return { ...state, busy: false }

  return state
}

export type InstructionSaveDraft =
  | { readonly ok: true; readonly key: string; readonly value: JsonValue }
  | { readonly ok: false; readonly error: "invalid-key" | "invalid-value" }

export function validateInstructionSave(
  state: Pick<SessionInstructionsState, "editing" | "key" | "value">,
): InstructionSaveDraft {
  const key = state.editing ?? state.key.trim()

  if (!state.editing && !isValidInstructionKey(key)) return { ok: false, error: "invalid-key" }
  const parsed = parseInstructionValue(state.value)

  if (!parsed.ok) return { ok: false, error: "invalid-value" }

  return { ok: true, key, value: parsed.value }
}

/**
 * Reusable editor for one session's API-managed instruction entries. Tolerates an absent or unavailable endpoint and
 * lets the host supply the generated experimental client through `createSessionInstructionsApi`.
 */
export function SessionInstructionsPanel(props: {
  sessionID: string
  api?: SessionInstructionsApi
  class?: string
}): JSX.Element {
  const i18n = useI18n()
  const [state, setState] = createStore<SessionInstructionsState>(initialSessionInstructionsState())
  const dispatch = (event: SessionInstructionsEvent) =>
    setState(transitionSessionInstructions(untrack(() => state), event))
  let request = 0

  const load = async (sessionID: string) => {
    const api = props.api
    const ticket = ++request

    if (!api) {
      dispatch({ type: "load.unavailable" })

      return
    }
    dispatch({ type: "load.started" })
    try {
      const entries = await api.list(sessionID)

      if (ticket !== request) return
      dispatch({ type: "load.ready", entries })
    } catch {
      if (ticket !== request) return
      dispatch({ type: "load.unavailable" })
    }
  }

  onMount(() => {
    void load(props.sessionID)
  })
  createComputed(
    on(
      () => props.sessionID,
      (sessionID) => {
        void load(sessionID)
      },
      { defer: true },
    ),
  )

  const submit = async () => {
    const api = props.api

    if (!api) return
    const draft = validateInstructionSave(untrack(() => state))

    if (!draft.ok) {
      dispatch({
        type: "form.error",
        error: i18n.t(
          draft.error === "invalid-key" ? "ui.sessionInstructions.invalidKey" : "ui.sessionInstructions.invalidValue",
        ),
      })

      return
    }
    dispatch({ type: "operation.started" })
    try {
      await api.put(props.sessionID, draft.key, draft.value)
      dispatch({ type: "form.reset" })
      await load(props.sessionID)
    } catch {
      dispatch({ type: "operation.failed", error: i18n.t("ui.sessionInstructions.failed") })
    } finally {
      dispatch({ type: "operation.finished" })
    }
  }

  const remove = async (entry: SessionInstructionEntry) => {
    const api = props.api

    if (!api) return
    dispatch({ type: "operation.started" })
    try {
      await api.remove(props.sessionID, entry.key)
      if (untrack(() => state.editing) === entry.key) dispatch({ type: "form.reset" })
      await load(props.sessionID)
    } catch {
      dispatch({ type: "operation.failed", error: i18n.t("ui.sessionInstructions.failed") })
    } finally {
      dispatch({ type: "operation.finished" })
    }
  }

  return (
    <section
      data-component="session-instructions"
      data-state={state.status}
      class={props.class}
      aria-busy={state.busy ? "true" : undefined}
    >
      <header data-slot="session-instructions-header">
        <h2 data-slot="session-instructions-title">{i18n.t("ui.sessionInstructions.title")}</h2>
      </header>

      <Show when={state.error}>
        {(error) => (
          <p role="alert" data-slot="session-instructions-error">
            {error()}
          </p>
        )}
      </Show>

      <Show when={state.status === "loading"}>
        <p data-slot="session-instructions-status">{i18n.t("ui.sessionInstructions.loading")}</p>
      </Show>

      <Show when={state.status === "unavailable"}>
        <p data-slot="session-instructions-status">{i18n.t("ui.sessionInstructions.unavailable")}</p>
        <button type="button" data-action="retry" onClick={() => void load(props.sessionID)}>
          {i18n.t("ui.sessionInstructions.retry")}
        </button>
      </Show>

      <Show when={state.status === "ready"}>
        <Show
          when={state.entries.length > 0}
          fallback={<p data-slot="session-instructions-empty">{i18n.t("ui.sessionInstructions.empty")}</p>}
        >
          <ul data-slot="session-instructions-list">
            <For each={state.entries}>
              {(entry) => (
                <li data-slot="session-instructions-entry" data-entry-key={entry.key}>
                  <div data-slot="session-instructions-entry-header">
                    <code data-slot="session-instructions-key">{entry.key}</code>
                    <div data-slot="session-instructions-actions">
                      <button
                        type="button"
                        data-action="edit"
                        aria-label={i18n.t("ui.sessionInstructions.editKey", { key: entry.key })}
                        onClick={() => dispatch({ type: "form.edit", entry })}
                      >
                        {i18n.t("ui.sessionInstructions.edit")}
                      </button>
                      <button
                        type="button"
                        data-action="remove"
                        aria-label={i18n.t("ui.sessionInstructions.removeKey", { key: entry.key })}
                        disabled={state.busy}
                        onClick={() => void remove(entry)}
                      >
                        {i18n.t("ui.sessionInstructions.remove")}
                      </button>
                    </div>
                  </div>
                  <pre data-slot="session-instructions-value">{JSON.stringify(entry.value, null, 2)}</pre>
                </li>
              )}
            </For>
          </ul>
        </Show>

        <form
          data-slot="session-instructions-form"
          onSubmit={(event) => {
            event.preventDefault()
            void submit()
          }}
        >
          <Show when={state.editing}>
            {(key) => (
              <p data-slot="session-instructions-editing">
                {i18n.t("ui.sessionInstructions.editing", { key: key() })}
              </p>
            )}
          </Show>
          <label data-slot="session-instructions-field">
            <span>{i18n.t("ui.sessionInstructions.key")}</span>
            <input
              name="key"
              value={state.key}
              disabled={!!state.editing}
              placeholder={i18n.t("ui.sessionInstructions.keyPlaceholder")}
              onInput={(event) => dispatch({ type: "form.key", key: event.currentTarget.value })}
            />
          </label>
          <label data-slot="session-instructions-field">
            <span>{i18n.t("ui.sessionInstructions.value")}</span>
            <textarea
              name="value"
              rows={4}
              value={state.value}
              placeholder={i18n.t("ui.sessionInstructions.valuePlaceholder")}
              onInput={(event) => dispatch({ type: "form.value", value: event.currentTarget.value })}
            />
          </label>
          <Show when={state.formError}>
            {(error) => (
              <p role="alert" data-slot="session-instructions-form-error">
                {error()}
              </p>
            )}
          </Show>
          <div data-slot="session-instructions-form-actions">
            <button type="submit" data-action="save" disabled={state.busy}>
              {state.editing ? i18n.t("ui.sessionInstructions.save") : i18n.t("ui.sessionInstructions.addEntry")}
            </button>
            <Show when={state.editing}>
              <button type="button" data-action="cancel" onClick={() => dispatch({ type: "form.reset" })}>
                {i18n.t("ui.sessionInstructions.cancel")}
              </button>
            </Show>
          </div>
        </form>
      </Show>
    </section>
  )
}
