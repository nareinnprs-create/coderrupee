import { Badge } from "@coderrupee/ui/badge"
import { Button } from "@coderrupee/ui/button"
import { useDialog } from "@coderrupee/ui/context/dialog"
import { Dialog } from "@coderrupee/ui/dialog-compat"
import { IconButton } from "@coderrupee/ui/icon-button"
import { ProviderIcon } from "@coderrupee/ui/provider-icon"
import { useMutation } from "@tanstack/solid-query"
import { TextField } from "@coderrupee/ui/text-field"
import { showToast } from "@/shell/notifications/toast"
import { batch, createEffect, createMemo, createSignal, For, Show } from "solid-js"
import { createStore, produce } from "solid-js/store"
import { ExternalLink } from "@/components/external-link"
import { useData, useServer } from "@/runtime/server/current"
import { useLanguage } from "@/runtime/i18n/language"
import {
  buildCustomProviderDeletePatch,
  buildCustomProviderPatch,
  buildProviderEnabledPatch,
  customProviderConfigEntries,
  customProviderFormValues,
  headerRow,
  isCustomProvider,
  isProviderDisabled,
  modelRow,
  validateCustomProvider,
  type FormState,
  type ProviderConfigKey,
  type ProviderConfigMap,
} from "./dialog-custom-provider-form"

type Props = {
  onBack: () => void
  providerID?: string
}

export function DialogCustomProvider(props: Props) {
  const language = useLanguage()

  return (
    <Dialog
      class="h-full"
      title={
        <IconButton
          tabIndex={-1}
          icon="arrow-left"
          variant="ghost"
          onClick={props.onBack}
          aria-label={language.t("common.goBack")}
        />
      }
      transition
    >
      <CustomProviderForm initialProviderID={props.providerID} />
    </Dialog>
  )
}

type EditingProvider = {
  id: string
  entry: ProviderConfigMap
  sourceKey: ProviderConfigKey
}

export function CustomProviderForm(props: { autofocus?: boolean; initialProviderID?: string } = {}) {
  const dialog = useDialog()
  const language = useLanguage()
  const server = useServer()
  const data = useData()
  const serverSync = () => server.ctx.sync
  const config = () => serverSync().data.config
  const [editing, setEditing] = createSignal<EditingProvider | undefined>()
  const [deleteTarget, setDeleteTarget] = createSignal<EditingProvider | undefined>()
  const editingID = () => editing()?.id

  const [form, setForm] = createStore<FormState>({
    providerID: "",
    name: "",
    baseURL: "",
    apiKey: "",
    apiKeyPresent: false,
    apiKeyClear: false,
    models: [modelRow()],
    headers: [headerRow()],
    err: {},
  })

  const customProviders = createMemo(() =>
    customProviderConfigEntries(config()).filter(({ entry }) => isCustomProvider(entry)),
  )

  const existingProviderIDs = createMemo(
    () =>
      new Set([
        ...Object.keys(config().provider ?? {}),
        ...Object.keys(config().providers ?? {}),
        ...(data.location.provider.list()?.map((provider) => provider.id) ?? []),
        ...(data.location.integration.list()?.map((integration) => integration.id) ?? []),
      ]),
  )

  const edit = (id: string, entry: ProviderConfigMap, sourceKey: ProviderConfigKey) => {
    const values = customProviderFormValues(entry, sourceKey)

    setDeleteTarget(undefined)
    setEditing({ id, entry, sourceKey })
    batch(() => {
      setForm({
        providerID: id,
        name: values.name || id,
        baseURL: values.baseURL,
        apiKey: values.apiKey,
        apiKeyPresent: values.apiKeyPresent,
        apiKeyClear: false,
        models: values.models,
        headers: values.headers,
        err: {},
      })
    })
  }

  let appliedInitial = false
  createEffect(() => {
    const id = props.initialProviderID
    if (!id || appliedInitial) return
    const found = customProviderConfigEntries(config()).find((item) => item.id === id)
    if (!found) return
    appliedInitial = true
    edit(found.id, found.entry, found.sourceKey)
  })

  const addModel = () => {
    setForm(
      "models",
      produce((rows) => {
        rows.push(modelRow())
      }),
    )
  }

  const removeModel = (index: number) => {
    setForm(
      "models",
      produce((rows) => {
        rows.splice(index, 1)
      }),
    )
  }

  const addHeader = () => {
    setForm(
      "headers",
      produce((rows) => {
        rows.push(headerRow())
      }),
    )
  }

  const removeHeader = (index: number) => {
    setForm(
      "headers",
      produce((rows) => {
        rows.splice(index, 1)
      }),
    )
  }

  const setField = (key: "providerID" | "name" | "baseURL" | "apiKey", value: string) => {
    if (key === "providerID" && editingID()) return
    batch(() => {
      setForm(key, value)
      if (key === "apiKey") {
        if (value.trim()) setForm("apiKeyClear", false)
        return
      }
      setForm("err", key, undefined)
    })
  }

  const setModel = (index: number, key: "id" | "name", value: string) => {
    if (key === "id" && form.models[index]?.originalID) return
    batch(() => {
      setForm("models", index, key, value)
      setForm("models", index, "err", key, undefined)
    })
  }

  const setHeader = (index: number, key: "key" | "value", value: string) => {
    batch(() => {
      setForm("headers", index, key, value)
      if (key === "key" || value.trim()) setForm("headers", index, "redacted", false)
      setForm("headers", index, "err", key, undefined)
    })
  }

  const validate = () => {
    const current = editing()
    const output = validateCustomProvider({
      form,
      t: language.t,
      disabledProviders: config().disabled_providers ?? [],
      existingProviderIDs: existingProviderIDs(),
      editingID: current?.id,
      existing: current?.entry,
    })
    batch(() => {
      setForm("err", output.err)
      output.models.forEach((err, index) => setForm("models", index, "err", err))
      output.headers.forEach((err, index) => setForm("headers", index, "err", err))
    })
    return output.result
  }

  const saveMutation = useMutation(() => ({
    mutationFn: async () => {
      const current = editing()
      const output = buildCustomProviderPatch({
        form,
        existing: current?.entry,
        sourceKey: current?.sourceKey ?? "provider",
        disabledProviders: config().disabled_providers ?? [],
        editingID: current?.id,
      })
      await serverSync().updateConfig(output.patch)
      return output
    },
    onSuccess: (result) => {
      dialog.close()
      showToast({
        variant: "success",
        icon: "circle-check",
        title: language.t("provider.connect.toast.connected.title", { provider: result.name }),
        description: language.t("provider.connect.toast.connected.description", { provider: result.name }),
      })
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : String(err)
      showToast({ title: language.t("common.requestFailed"), description: message })
    },
  }))

  const save = (e: SubmitEvent) => {
    e.preventDefault()
    if (saveMutation.isPending) return

    const result = validate()
    if (!result) return
    saveMutation.mutate()
  }

  const deleteProvider = (target: EditingProvider) => {
    const name = typeof target.entry.name === "string" ? target.entry.name : target.id
    void serverSync()
      .updateConfig(buildCustomProviderDeletePatch(target.id, target.sourceKey, config()))
      .then(() => {
        setDeleteTarget(undefined)
        if (editing()?.id === target.id) {
          setEditing(undefined)
          batch(() => {
            setForm({
              providerID: "",
              name: "",
              baseURL: "",
              apiKey: "",
              apiKeyPresent: false,
              apiKeyClear: false,
              models: [modelRow()],
              headers: [headerRow()],
              err: {},
            })
          })
        }
        showToast({
          variant: "success",
          icon: "circle-check",
          title: language.t("provider.disconnect.toast.disconnected.title", { provider: name }),
          description: language.t("provider.disconnect.toast.disconnected.description", { provider: name }),
        })
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : String(err)
        showToast({ title: language.t("common.requestFailed"), description: message })
      })
  }

  const setEnabled = (target: EditingProvider, enabled: boolean) => {
    void serverSync()
      .updateConfig(buildProviderEnabledPatch(target.id, enabled, config(), target.entry, target.sourceKey))
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : String(err)
        showToast({ title: language.t("common.requestFailed"), description: message })
      })
  }

  return (
    <div class="flex flex-col gap-6 px-2.5 pb-3 overflow-y-auto max-h-[60vh]">
      <div class="px-2.5 flex gap-4 items-center">
        <ProviderIcon id="synthetic" class="size-5 shrink-0 icon-strong-base" />
        <div class="text-16-medium text-text-strong">{language.t("provider.custom.title")}</div>
      </div>

      <Show when={customProviders().length > 0}>
        <div data-component="custom-provider-existing" class="px-2.5 flex flex-col gap-2">
          <div class="text-12-medium text-text-weak">{language.t("settings.providers.tag.custom")}</div>
          <For each={customProviders()}>
            {(item) => (
              <div class="flex flex-col gap-1" data-provider-id={item.id}>
                <div class="flex items-center gap-2">
                  <span class="min-w-0 flex-1 truncate text-14-regular text-text-base">
                    {typeof item.entry.name === "string" ? item.entry.name : item.id}
                  </span>
                  <Show when={isProviderDisabled(item.id, item.entry, config())}>
                    <Badge>{language.t("mcp.status.disabled")}</Badge>
                  </Show>
                  <Show when={deleteTarget()?.id === item.id} fallback={
                    <>
                      <Show when={isProviderDisabled(item.id, item.entry, config())}>
                        <Button type="button" size="small" variant="ghost" onClick={() => setEnabled(item, true)}>
                          {language.t("session.websearch.enable")}
                        </Button>
                      </Show>
                      <Button
                        type="button"
                        size="small"
                        variant="ghost"
                        onClick={() => edit(item.id, item.entry, item.sourceKey)}
                      >
                        {language.t("common.edit")}
                      </Button>
                      <IconButton
                        type="button"
                        icon="trash"
                        variant="ghost"
                        onClick={() => setDeleteTarget(item)}
                        aria-label={language.t("common.delete")}
                      />
                    </>
                  }>
                    <span class="text-12-regular text-text-weak">
                      {language.t("workspace.delete.confirm", {
                        name: typeof item.entry.name === "string" ? item.entry.name : item.id,
                      })}
                    </span>
                    <Button type="button" size="small" variant="ghost" onClick={() => setDeleteTarget(undefined)}>
                      {language.t("common.cancel")}
                    </Button>
                    <Button type="button" size="small" variant="danger" onClick={() => deleteProvider(item)}>
                      {language.t("common.delete")}
                    </Button>
                  </Show>
                </div>
              </div>
            )}
          </For>
        </div>
      </Show>

      <form onSubmit={save} class="px-2.5 pb-6 flex flex-col gap-6">
        <p class="text-14-regular text-text-base">
          {language.t("provider.custom.description.prefix")}
          <ExternalLink href="https://coderrupee.opraiz.com/docs/providers/#custom-provider" tabIndex={-1}>
            {language.t("provider.custom.description.link")}
          </ExternalLink>
          {language.t("provider.custom.description.suffix")}
        </p>

        <div class="flex flex-col gap-4">
          <TextField
            autofocus={props.autofocus ?? true}
            label={language.t("provider.custom.field.providerID.label")}
            placeholder={language.t("provider.custom.field.providerID.placeholder")}
            description={language.t("provider.custom.field.providerID.description")}
            value={form.providerID}
            readOnly={!!editingID()}
            onChange={(v) => setField("providerID", v)}
            validationState={form.err.providerID ? "invalid" : undefined}
            error={form.err.providerID}
          />
          <TextField
            label={language.t("provider.custom.field.name.label")}
            placeholder={language.t("provider.custom.field.name.placeholder")}
            value={form.name}
            onChange={(v) => setField("name", v)}
            validationState={form.err.name ? "invalid" : undefined}
            error={form.err.name}
          />
          <TextField
            label={language.t("provider.custom.field.baseURL.label")}
            placeholder={language.t("provider.custom.field.baseURL.placeholder")}
            value={form.baseURL}
            onChange={(v) => setField("baseURL", v)}
            validationState={form.err.baseURL ? "invalid" : undefined}
            error={form.err.baseURL}
          />
          <div class="flex flex-col gap-2">
            <TextField
              label={language.t("provider.custom.field.apiKey.label")}
              placeholder={language.t("provider.custom.field.apiKey.placeholder")}
              description={language.t("provider.custom.field.apiKey.description")}
              value={form.apiKey}
              onChange={(v) => setField("apiKey", v)}
            />
            <Show when={editingID() && form.apiKeyPresent && !form.apiKeyClear}>
              <Button
                type="button"
                size="small"
                variant="ghost"
                class="self-start"
                onClick={() =>
                  batch(() => {
                    setForm("apiKey", "")
                    setForm("apiKeyClear", true)
                  })
                }
              >
                {language.t("common.delete")}
              </Button>
            </Show>
          </div>
        </div>

        <div class="flex flex-col gap-3">
          <label class="text-12-medium text-text-weak">{language.t("provider.custom.models.label")}</label>
          <For each={form.models}>
            {(m, i) => (
              <div class="flex gap-2 items-start" data-row={m.row}>
                <div class="flex-1">
                  <TextField
                    label={language.t("provider.custom.models.id.label")}
                    hideLabel
                    placeholder={language.t("provider.custom.models.id.placeholder")}
                    value={m.id}
                    readOnly={!!m.originalID}
                    onChange={(v) => setModel(i(), "id", v)}
                    validationState={m.err.id ? "invalid" : undefined}
                    error={m.err.id}
                  />
                </div>
                <div class="flex-1">
                  <TextField
                    label={language.t("provider.custom.models.name.label")}
                    hideLabel
                    placeholder={language.t("provider.custom.models.name.placeholder")}
                    value={m.name}
                    onChange={(v) => setModel(i(), "name", v)}
                    validationState={m.err.name ? "invalid" : undefined}
                    error={m.err.name}
                  />
                </div>
                <IconButton
                  type="button"
                  icon="trash"
                  variant="ghost"
                  class="mt-1.5"
                  onClick={() => removeModel(i())}
                  aria-label={language.t("provider.custom.models.remove")}
                />
              </div>
            )}
          </For>
          <Button type="button" size="small" variant="ghost" icon="plus-small" onClick={addModel} class="self-start">
            {language.t("provider.custom.models.add")}
          </Button>
        </div>

        <div class="flex flex-col gap-3">
          <label class="text-12-medium text-text-weak">{language.t("provider.custom.headers.label")}</label>
          <For each={form.headers}>
            {(h, i) => (
              <div class="flex gap-2 items-start" data-row={h.row}>
                <div class="flex-1">
                  <TextField
                    label={language.t("provider.custom.headers.key.label")}
                    hideLabel
                    placeholder={language.t("provider.custom.headers.key.placeholder")}
                    value={h.key}
                    onChange={(v) => setHeader(i(), "key", v)}
                    validationState={h.err.key ? "invalid" : undefined}
                    error={h.err.key}
                  />
                </div>
                <div class="flex-1">
                  <TextField
                    label={language.t("provider.custom.headers.value.label")}
                    hideLabel
                    placeholder={language.t("provider.custom.headers.value.placeholder")}
                    value={h.value}
                    onChange={(v) => setHeader(i(), "value", v)}
                    validationState={h.err.value ? "invalid" : undefined}
                    error={h.err.value}
                  />
                </div>
                <IconButton
                  type="button"
                  icon="trash"
                  variant="ghost"
                  class="mt-1.5"
                  onClick={() => removeHeader(i())}
                  aria-label={language.t("provider.custom.headers.remove")}
                />
              </div>
            )}
          </For>
          <Button type="button" size="small" variant="ghost" icon="plus-small" onClick={addHeader} class="self-start">
            {language.t("provider.custom.headers.add")}
          </Button>
        </div>

        <div class="flex items-center gap-2">
          <Button
            class="w-auto self-start"
            type="submit"
            size="large"
            variant="primary"
            disabled={saveMutation.isPending}
          >
            {saveMutation.isPending ? language.t("common.saving") : language.t("common.submit")}
          </Button>
          <Show when={editing()}>
            {(current) => (
              <Button
                type="button"
                class="w-auto self-start"
                size="large"
                variant="ghost"
                onClick={() => setDeleteTarget(current())}
              >
                {language.t("common.delete")}
              </Button>
            )}
          </Show>
        </div>
      </form>
    </div>
  )
}
