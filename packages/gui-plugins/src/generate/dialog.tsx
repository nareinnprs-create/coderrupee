/* oxlint-disable typescript-eslint/unbound-method -- SDK UI components are standalone functions on the context. */
import { createMemo, createSignal, For, Match, onCleanup, Show, Switch } from "solid-js"
import { createKeyed, usePlugin, type DialogHandle, type ServerRef } from "@coderrupee/plugin/gui"
import {
  generateImage,
  generateSpeech,
  generateTranscription,
  generateVideo,
  GENERATE_CONTRACT,
  type GenerateMedia,
  type GenerateMode,
  type GenerateOutcome,
} from "./api"
import type definition from "./index"

function fileBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : ""
      const comma = result.indexOf(",")
      resolve(comma >= 0 ? result.slice(comma + 1) : result)
    }
    reader.onerror = () => reject(reader.error ?? new Error("Could not read file"))
    reader.readAsDataURL(file)
  })
}

function MediaPreview(props: { readonly media: GenerateMedia; readonly server: ServerRef | undefined }) {
  const ctx = usePlugin<typeof definition>()
  const [loaded, setLoaded] = createSignal<string>()
  const [failed, setFailed] = createSignal(false)
  const target = createMemo(() => {
    const uri = props.media.dataUrl ?? props.media.url

    if (!uri) return undefined
    if (!uri.startsWith("/")) return { type: "direct" as const, uri }
    const server = props.server
    const base = server?.url
    const url = base && URL.canParse(base) ? new URL(uri, base.endsWith("/") ? base : `${base}/`).href : uri

    return { type: "fetch" as const, url, password: server?.password }
  })

  createKeyed(target, (current) => {
    setLoaded(undefined)
    setFailed(false)

    if (!current || current.type === "direct") return
    const controller = new AbortController()
    let objectURL: string | undefined
    const headers: Record<string, string> = {}
    if (current.password) headers.authorization = `Basic ${btoa(`coderrupee:${current.password}`)}`

    void fetch(current.url, { headers, signal: AbortSignal.any([ctx.signal, controller.signal]) })
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)

        return new Blob([await response.arrayBuffer()], { type: props.media.mime })
      })
      .then(
        (blob) => {
          if (controller.signal.aborted) return
          objectURL = URL.createObjectURL(blob)
          setLoaded(objectURL)
        },
        () => {
          if (!controller.signal.aborted) setFailed(true)
        },
      )
    onCleanup(() => {
      controller.abort()
      if (objectURL) URL.revokeObjectURL(objectURL)
    })
  })

  const src = () => {
    const current = target()

    if (!current) return undefined
    if (current.type === "direct") return current.uri

    return loaded()
  }

  return (
    <Show
      when={src()}
      fallback={
        <div class="flex h-16 items-center justify-center text-[11px] text-v2-text-text-faint">
          {failed() ? ctx.t("error.media") : <ctx.ui.Loader size="small" />}
        </div>
      }
    >
      {(value) => (
        <Switch fallback={<span class="text-[11px] text-v2-text-text-faint">{props.media.mime}</span>}>
          <Match when={props.media.mime.startsWith("image/")}>
            <img src={value()} alt={ctx.t("mode.image")} class="max-h-48 w-full rounded object-contain" />
          </Match>
          <Match when={props.media.mime.startsWith("audio/")}>
            <audio controls src={value()} class="w-full" />
          </Match>
          <Match when={props.media.mime.startsWith("video/")}>
            <video controls src={value()} class="max-h-48 w-full rounded" />
          </Match>
        </Switch>
      )}
    </Show>
  )
}

export default function GenerateDialog(props: {
  readonly dialog: DialogHandle
  readonly initialMode?: GenerateMode
  readonly initialPrompt?: string
}) {
  const ctx = usePlugin<typeof definition>()
  const [mode, setMode] = createSignal<GenerateMode>(props.initialMode ?? "image")
  const [prompt, setPrompt] = createSignal(props.initialPrompt ?? "")
  const [model, setModel] = createSignal("")
  const [file, setFile] = createSignal<File>()
  const [running, setRunning] = createSignal(false)
  const [outcome, setOutcome] = createSignal<GenerateOutcome>()
  const controller = new AbortController()
  onCleanup(() => controller.abort())

  const server = () => {
    const current = ctx.sessions.current()?.server
    if (current) return current

    return ctx.servers
      .list()
      .map((id) => ctx.servers.get(id))
      .find((item) => item?.builtin || item?.local)
  }

  const modes: readonly GenerateMode[] = ["image", "speech", "transcription", "video"]
  const submitLabel = () => (mode() === "transcription" ? ctx.t("action.transcribe") : ctx.t("action.generate"))

  const run = async () => {
    if (running()) return
    const target = server()

    if (!target) {
      setOutcome({ status: "error", kind: "error", message: ctx.t("error.noServer") })
      return
    }
    const text = prompt().trim()

    if (mode() !== "transcription" && !text) return
    if (mode() === "transcription" && !file()) return
    setRunning(true)
    setOutcome(undefined)
    const options = {
      baseUrl: target.url,
      password: target.password,
      signal: AbortSignal.any([ctx.signal, controller.signal]),
      model: model().trim() || undefined,
    }
    try {
      const result =
        mode() === "image"
          ? await generateImage({ ...options, prompt: text })
          : mode() === "speech"
            ? await generateSpeech({ ...options, text })
            : mode() === "video"
              ? await generateVideo({ ...options, prompt: text })
              : await (async () => {
                  const selected = file()
                  if (!selected) return { status: "error", kind: "error", message: ctx.t("error.noFile") } as const
                  const data = await fileBase64(selected)

                  return generateTranscription({
                    ...options,
                    audio: { data, mime: selected.type || "audio/mpeg", name: selected.name },
                  })
                })()

      if (controller.signal.aborted) return
      setOutcome(result)
    } finally {
      if (!controller.signal.aborted) setRunning(false)
    }
  }

  const outcomeError = () => {
    const value = outcome()

    return value?.status === "error" ? value : undefined
  }

  const outcomeText = () => {
    const value = outcome()

    return value?.status === "ok" && value.kind === "text" ? value.text : undefined
  }

  const outcomeMedia = (): readonly GenerateMedia[] => {
    const value = outcome()

    return value?.status === "ok" && value.kind === "media" ? value.media : []
  }

  const insertText = (text: string) => {
    ctx.screen.current()?.composer.insert(text)
    props.dialog.close()
  }

  return (
    <ctx.ui.Dialog
      title={ctx.t("dialog.title")}
      description={ctx.t("dialog.description")}
      footer={
        <>
          <ctx.ui.Button variant="ghost" onClick={props.dialog.close}>
            {ctx.t("action.close")}
          </ctx.ui.Button>
          <ctx.ui.Button variant="contrast" busy={running()} disabled={running()} onClick={() => void run()}>
            {submitLabel()}
          </ctx.ui.Button>
        </>
      }
    >
      <div class="flex flex-col gap-3" data-slot="generate-dialog">
        <ctx.ui.Select
          label={ctx.t("field.mode")}
          value={mode()}
          options={modes.map((value) => ({ value, label: ctx.t(`mode.${value}`) }))}
          onChange={setMode}
        />
        <Show when={mode() === "transcription"}>
          <label class="flex flex-col gap-1 text-[12px] text-v2-text-text-muted">
            <span>{ctx.t("field.audio")}</span>
            <input
              type="file"
              accept="audio/*"
              aria-label={ctx.t("field.audio")}
              onChange={(event) => setFile(event.currentTarget.files?.[0])}
            />
          </label>
        </Show>
        <Show when={mode() !== "transcription"}>
          <ctx.ui.TextInput
            label={mode() === "speech" ? ctx.t("field.text") : ctx.t("field.prompt")}
            placeholder={mode() === "speech" ? ctx.t("placeholder.text") : ctx.t("placeholder.prompt")}
            value={prompt()}
            onInput={setPrompt}
            onSubmit={() => void run()}
            autofocus
          />
        </Show>
        <ctx.ui.TextInput
          label={ctx.t("field.model")}
          placeholder="provider/model"
          value={model()}
          onInput={setModel}
        />
        <Show when={running()}>
          <div class="flex items-center gap-2 text-[12px] text-v2-text-text-muted" role="status">
            {/* oxlint-disable-next-line typescript-eslint/unbound-method -- SDK UI components are standalone functions on the context. */}
            <ctx.ui.Loader size="small" />
            <span>{ctx.t("status.running")}</span>
          </div>
        </Show>
        <Show when={outcomeError()}>
          {(error) => (
            <div class="rounded-md border border-v2-border-border-muted p-2 text-[12px] text-text-danger-base" role="alert">
              <Show when={error().kind === "provider-missing"} fallback={<span>{error().message}</span>}>
                <div>{ctx.t("error.providerMissing")}</div>
                <div class="mt-1 text-v2-text-text-muted">{error().message}</div>
              </Show>
              <Show when={error().kind === "unsupported"}>
                <div class="mt-1 text-v2-text-text-muted">{ctx.t("error.unsupported", { contract: GENERATE_CONTRACT.image })}</div>
              </Show>
            </div>
          )}
        </Show>
        <Show when={outcomeText()}>
          {(text) => (
            <div class="flex flex-col gap-2">
              <div class="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-md border border-v2-border-border-muted p-2 text-[12px] text-v2-text-text-base" data-scrollable>
                {text()}
              </div>
              <ctx.ui.Button size="small" onClick={() => insertText(text())}>
                {ctx.t("action.insert")}
              </ctx.ui.Button>
            </div>
          )}
        </Show>
        <Show when={outcomeMedia().length > 0}>
          <div class="flex max-h-64 flex-col gap-2 overflow-y-auto" data-scrollable>
            <For each={outcomeMedia()}>
              {(media) => <MediaPreview media={media} server={server()} />}
            </For>
          </div>
        </Show>
      </div>
    </ctx.ui.Dialog>
  )
}
