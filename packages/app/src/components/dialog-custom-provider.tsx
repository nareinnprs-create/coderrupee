import { Button } from "@coderrupee/ui/button"
import { useDialog } from "@coderrupee/ui/context/dialog"
import { Dialog } from "@coderrupee/ui/dialog-compat"
import { IconButton } from "@coderrupee/ui/icon-button"
import { ProviderIcon } from "@coderrupee/ui/provider-icon"
import { useMutation } from "@tanstack/solid-query"
import { TextField } from "@coderrupee/ui/text-field"
import { showToast } from "@/shell/notifications/toast"
import { batch, createMemo, createSignal, For, Show } from "solid-js"
import { createStore, produce } from "solid-js/store"
import { ExternalLink } from "@/components/external-link"
import { useData, useServer } from "@/runtime/server/current"
import { useLanguage } from "@/runtime/i18n/language"
import type { ConfigProvider } from "@/runtime/server/types"
import { type FormState, headerRow, modelRow, validateCustomProvider } from "./dialog-custom-provider-form"

const OPENAI_COMPATIBLE = "@ai-sdk/openai-compatible"

type Props = {
  onBack: () => void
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
      <CustomProviderForm />
    </Dialog>
  )
}

export function CustomProviderForm(props: { autofocus?: boolean } = {}) {
  const dialog = useDialog()
  const language = useLanguage()
  const server = useServer()
  const data = useData()
  const serverSync = () => server.ctx.sync
  const config = () => serverSync().data.config
  const [editingID, setEditingID] = createSignal<string | undefined>()

  const [form, setForm] = createStore<FormState>({
    providerID: "",
    name: "",
    baseURL: "",
    apiKey: "",
    models: [modelRow()],
    headers: [headerRow()],
    err: {},
  })

  const customProviders = createMemo(() =>
    Object.entries(config().provider ?? {}).filter(([, entry]) => isCustomProvider(entry)),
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

  const edit = (id: string, entry: ConfigProvider) => {
    const options = isRecord(entry.options) ? entry.options : {}
    const headers = isRecord(options.headers)
      ? Object.entries(options.headers)
          .filter((pair): pair is [string, string] => typeof pair[1] === "string")
          .map(([key, value]) => ({ ...headerRow(), key, value }))
      : []
    const models = isRecord(entry.models)
      ? Object.entries(entry.models).map(([modelID, value]) => ({
          ...modelRow(),
          id: modelID,
          name: isRecord(value) && typeof value.name === "string" ? value.name : modelID,
        }))
      : []

    setEditingID(id)
    batch(() => {
      setForm({
        providerID: id,
        name: typeof entry.name === "string" ? entry.name : id,
        baseURL: typeof options.baseURL === "string" ? options.baseURL : "",
        apiKey: typeof options.apiKey === "string" ? options.apiKey : "",
        models: models.length ? models : [modelRow()],
        headers: headers.length ? headers : [headerRow()],
        err: {},
      })
    })
  }

  const addModel = () => {
    setForm(
      "models",
      produce((rows) => {
        rows.push(modelRow())
      }),
    )
  }

  const removeModel = (index: number) => {
    if (form.models.length <= 1) return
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
    if (form.headers.length <= 1) return
    setForm(
      "headers",
      produce((rows) => {
        rows.splice(index, 1)
      }),
    )
  }

  const setField = (key: "providerID" | "name" | "baseURL" | "apiKey", value: string) => {
    setForm(key, value)
    if (key === "apiKey") return
    setForm("err", key, undefined)
  }

  const setModel = (index: number, key: "id" | "name", value: string) => {
    batch(() => {
      setForm("models", index, key, value)
      setForm("models", index, "err", key, undefined)
    })
  }

  const setHeader = (index: number, key: "key" | "value", value: string) => {
    batch(() => {
      setForm("headers", index, key, value)
      setForm("headers", index, "err", key, undefined)
    })
  }

  const validate = () => {
    const output = validateCustomProvider({
      form,
      t: language.t,
      disabledProviders: config().disabled_providers ?? [],
      existingProviderIDs: existingProviderIDs(),
      editingID: editingID(),
    })
    batch(() => {
      setForm("err", output.err)
      output.models.forEach((err, index) => setForm("models", index, "err", err))
      output.headers.forEach((err, index) => setForm("headers", index, "err", err))
    })
    return output.result
  }

  const saveMutation = useMutation(() => ({
    mutationFn: async (result: NonNullable<ReturnType<typeof validate>>) => {
      const current = config()
      const disabledProviders = current.disabled_providers ?? []
      const nextDisabled = disabledProviders.filter((id) => id !== result.providerID)
      const providers = { ...(current.provider ?? {}) }
      const existing = providers[result.providerID]
      const existingOptions = existing && isRecord(existing.options) ? existing.options : {}
      const next = {
        ...result.config,
        ...(existing
          ? {
              options: { ...existingOptions, ...result.config.options },
              ...(Array.isArray(existing.env) && !result.config.env ? { env: existing.env } : {}),
            }
          : {}),
      }

      await serverSync().updateConfig({
        provider: { ...providers, [result.providerID]: next },
        disabled_providers: nextDisabled,
      })
      return result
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
    saveMutation.mutate(result)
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
            {([id, entry]) => (
              <div class="flex items-center gap-2">
                <span class="min-w-0 flex-1 truncate text-14-regular text-text-base">
                  {typeof entry.name === "string" ? entry.name : id}
                </span>
                <Button type="button" size="small" variant="ghost" onClick={() => edit(id, entry)}>
                  {language.t("common.edit")}
                </Button>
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
          <TextField
            label={language.t("provider.custom.field.apiKey.label")}
            placeholder={language.t("provider.custom.field.apiKey.placeholder")}
            description={language.t("provider.custom.field.apiKey.description")}
            value={form.apiKey}
            onChange={(v) => setField("apiKey", v)}
          />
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
                  disabled={form.models.length <= 1}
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
                  disabled={form.headers.length <= 1}
                  aria-label={language.t("provider.custom.headers.remove")}
                />
              </div>
            )}
          </For>
          <Button type="button" size="small" variant="ghost" icon="plus-small" onClick={addHeader} class="self-start">
            {language.t("provider.custom.headers.add")}
          </Button>
        </div>

        <Button
          class="w-auto self-start"
          type="submit"
          size="large"
          variant="primary"
          disabled={saveMutation.isPending}
        >
          {saveMutation.isPending ? language.t("common.saving") : language.t("common.submit")}
        </Button>
      </form>
    </div>
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

function isCustomProvider(entry: ConfigProvider) {
  return (
    entry.npm === OPENAI_COMPATIBLE || entry.package === OPENAI_COMPATIBLE || entry.api?.package === OPENAI_COMPATIBLE
  )
}
