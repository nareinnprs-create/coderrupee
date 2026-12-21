import { Component, For, Show, createMemo, createResource } from "solid-js"
import { createStore } from "solid-js/store"
import { Button } from "@coderrupee/ui/button"
import { Select } from "@coderrupee/ui/select"
import { TextInput } from "@coderrupee/ui/text-input"
import { useLanguage } from "@/runtime/i18n/language"
import { useServer } from "@/runtime/server/current"
import { formatServerError } from "@/runtime/server/errors"
import { SettingsList } from "@/settings/list"
import { SettingsRow } from "@/settings/row"
import { ExperimentalApiError, isUnsupportedError, type SecretEntry, type SecretScope } from "@/settings/experimental-api"
import { useExperimentalClient } from "@/settings/use-experimental-client"
import { useSettingsSurface } from "@/settings/surface"
import { buildSecretInput, secretMask, secretRows } from "./secrets-logic"
import "@/settings/settings.css"

const scopes: SecretScope[] = ["global", "project"]

export const SettingsSecrets: Component = () => {
  const language = useLanguage()
  const api = useExperimentalClient()
  const surface = useSettingsSurface()
  const server = useServer()
  const [state, setState] = createStore<{
    scope: SecretScope
    projectID: string
    name: string
    value: string
    editingName: string | undefined
    message: string | undefined
    busy: boolean
    version: number
  }>({
    scope: "global",
    projectID: "",
    name: "",
    value: "",
    editingName: undefined,
    message: undefined,
    busy: false,
    version: 0,
  })

  const projects = createMemo(() => server.ctx.projects.list())

  const [result, { refetch }] = createResource(
    () => `${state.version}:${state.scope}:${state.projectID}:${surface.server()?.key ?? ""}`,
    async () => {
      if (state.scope === "project" && !state.projectID.trim()) return []
      return api.secrets.list(state.scope, state.scope === "project" ? state.projectID.trim() : undefined)
    },
  )

  const secrets = createMemo(() => secretRows(result.latest ?? []))

  const messageFor = (error: unknown) => {
    if (isUnsupportedError(error)) return language.t("settings.secrets.unavailable")
    if (error instanceof ExperimentalApiError) {
      if (error.status === 0) return language.t("settings.experimental.noServer")
      if (!error.message) return language.t("settings.experimental.requestFailed", { status: error.status })
    }
    return formatServerError(error, language.t)
  }

  const resetEditor = () => {
    setState("name", "")
    setState("value", "")
    setState("editingName", undefined)
  }

  const save = async () => {
    const built = buildSecretInput({
      name: state.name,
      value: state.value,
      scope: state.scope,
      projectID: state.projectID,
    })

    if (built.error) {
      setState("message", language.t(built.error))
      return
    }

    setState("busy", true)
    setState("message", undefined)

    try {
      await api.secrets.set({
        name: built.name,
        value: built.value,
        scope: built.scope,
        projectID: built.projectID,
      })
      resetEditor()
      setState("version", (value) => value + 1)
      await refetch()
    } catch (error) {
      setState("message", messageFor(error))
    } finally {
      setState("busy", false)
    }
  }

  const remove = async (secret: SecretEntry) => {
    if (!secret.id) return
    setState("busy", true)
    setState("message", undefined)

    try {
      await api.secrets.remove({ secretID: secret.id })
      if (state.editingName === secret.name) resetEditor()
      setState("version", (value) => value + 1)
      await refetch()
    } catch (error) {
      setState("message", messageFor(error))
    } finally {
      setState("busy", false)
    }
  }

  const edit = (name: string) => {
    setState("name", name)
    setState("editingName", name)
    setState("value", "")
    setState("message", undefined)
  }

  return (
    <>
      <div class="settings-tab-header">
        <div class="settings-tab-header-row">
          <div class="flex min-w-0 flex-col gap-1">
            <h2 class="settings-tab-title">{language.t("settings.tab.secrets")}</h2>
            <span class="text-11-regular text-v2-text-text-muted">{language.t("settings.secrets.description")}</span>
          </div>
          <div class="settings-tab-header-actions">
            <Button size="small" variant="secondary" onClick={() => void refetch()} disabled={state.busy}>
              {language.t("settings.secrets.refresh")}
            </Button>
          </div>
        </div>
      </div>

      <div class="settings-tab-body settings-tab-body--sectioned">
        <div class="settings-section">
          <SettingsList>
            <SettingsRow
              title={language.t("settings.secrets.row.scope.title")}
              description={language.t("settings.secrets.row.scope.description")}
            >
              <div data-action="settings-secrets-scope">
                <Select
                  options={scopes}
                  current={state.scope}
                  value={(scope) => scope}
                  label={(scope) => language.t(`settings.secrets.scope.${scope}`)}
                  placement="bottom-end"
                  gutter={6}
                  onSelect={(scope) => {
                    if (!scope) return
                    resetEditor()
                    setState("scope", scope)
                  }}
                />
              </div>
            </SettingsRow>

            <Show when={state.scope === "project"}>
              <SettingsRow
                title={language.t("settings.secrets.row.directory.title")}
                description={language.t("settings.secrets.row.directory.description")}
              >
                <div class="flex flex-col gap-2" data-action="settings-secrets-directory">
                  <Show when={projects().length > 0}>
                    <Select
                      options={projects()}
                      current={projects().find((project) => project.id === state.projectID)}
                      value={(project) => project.id}
                      label={(project) => project.name || project.worktree}
                      placement="bottom-end"
                      gutter={6}
                      onSelect={(project) => project && setState("projectID", project.id)}
                    />
                  </Show>
                  <TextInput
                    type="text"
                    appearance="base"
                    value={state.projectID}
                    aria-label={language.t("settings.secrets.row.directory.title")}
                    placeholder={language.t("settings.secrets.row.directory.placeholder")}
                    onInput={(event) => setState("projectID", event.currentTarget.value)}
                  />
                </div>
              </SettingsRow>
            </Show>
          </SettingsList>
        </div>

        <div class="settings-section">
          <h3 class="settings-section-title">
            {state.editingName
              ? language.t("settings.secrets.editTitle", { name: state.editingName })
              : language.t("settings.secrets.addTitle")}
          </h3>
          <SettingsList>
            <SettingsRow
              title={language.t("settings.secrets.row.name.title")}
              description={language.t("settings.secrets.row.name.description")}
            >
              <TextInput
                data-action="settings-secrets-name"
                type="text"
                appearance="base"
                value={state.name}
                disabled={!!state.editingName}
                aria-label={language.t("settings.secrets.row.name.title")}
                placeholder={language.t("settings.secrets.row.name.placeholder")}
                autocomplete="off"
                spellcheck={false}
                onInput={(event) => setState("name", event.currentTarget.value)}
              />
            </SettingsRow>
            <SettingsRow
              title={language.t("settings.secrets.row.value.title")}
              description={language.t("settings.secrets.row.value.description")}
            >
              <TextInput
                data-action="settings-secrets-value"
                type="password"
                appearance="base"
                value={state.value}
                aria-label={language.t("settings.secrets.row.value.title")}
                placeholder={language.t("settings.secrets.row.value.placeholder")}
                autocomplete="new-password"
                spellcheck={false}
                onInput={(event) => setState("value", event.currentTarget.value)}
              />
            </SettingsRow>
            <div class="flex justify-end gap-2 py-3">
              <Show when={state.editingName}>
                <Button size="normal" variant="ghost" onClick={resetEditor} disabled={state.busy}>
                  {language.t("settings.secrets.cancel")}
                </Button>
              </Show>
              <Button
                size="normal"
                variant="secondary"
                onClick={() => void save()}
                disabled={state.busy || (state.scope === "project" && !state.projectID.trim())}
              >
                {state.editingName ? language.t("settings.secrets.update") : language.t("settings.secrets.add")}
              </Button>
            </div>
          </SettingsList>
          <span class="mt-2 block text-12-regular text-v2-text-text-muted">
            {language.t("settings.secrets.writeOnlyNote")}
          </span>
        </div>

        <Show when={state.message}>
          <div class="text-12-regular text-v2-text-text-danger" role="alert">
            {state.message}
          </div>
        </Show>

        <div class="settings-section">
          <h3 class="settings-section-title">
            {language.t("settings.secrets.listTitle", { scope: language.t(`settings.secrets.scope.${state.scope}`) })}
          </h3>
          <Show
            when={secrets().length > 0}
            fallback={
              <div class="text-12-regular text-v2-text-text-muted">
                <Show
                  when={!result.loading}
                  fallback={language.t("settings.secrets.loading")}
                >
                  {result.error
                    ? messageFor(result.error)
                    : state.scope === "project" && !state.projectID.trim()
                      ? language.t("settings.secrets.chooseDirectory")
                      : language.t("settings.secrets.empty")}
                </Show>
              </div>
            }
          >
            <SettingsList>
              <For each={secrets()}>
                {(secret) => (
                  <SettingsRow
                    title={secret.name}
                    description={`${secret.masked || secretMask} · ${language.t("settings.secrets.neverShown")}${
                      secret.updatedAt ? ` · ${new Date(secret.updatedAt).toLocaleString()}` : ""
                    }`}
                  >
                    <div class="flex items-center gap-2">
                      <Button
                        size="small"
                        variant="secondary"
                        disabled={state.busy}
                        onClick={() => edit(secret.name)}
                      >
                        {language.t("settings.secrets.edit")}
                      </Button>
                      <Button
                        size="small"
                        variant="ghost-danger"
                        disabled={state.busy || !secret.id}
                        onClick={() => void remove(secret)}
                      >
                        {language.t("settings.secrets.remove")}
                      </Button>
                    </div>
                  </SettingsRow>
                )}
              </For>
            </SettingsList>
          </Show>
        </div>
      </div>
    </>
  )
}
