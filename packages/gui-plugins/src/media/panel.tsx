import { createMemo, createSignal, For, Match, onCleanup, Show, Switch, type JSX } from "solid-js"
import { mediaHashFromUri } from "@coderrupee/client/promise"
import { createKeyed, createLatest, usePlugin, type MountedSession } from "@coderrupee/plugin/gui"
import { fetchSessionAssets, resolveAssetUrl, type SessionAssetFetchResult } from "./assets"
import { collectSessionMedia, filterMedia, MEDIA_FILTERS, turnAnchor, type MediaFilter, type MediaItem } from "./gallery"
import type definition from "./index"

type MediaTarget =
  | { readonly type: "direct"; readonly uri: string }
  | { readonly type: "media"; readonly hash: string; readonly api: MountedSession["server"]["client"]; readonly mime: string }
  | { readonly type: "path"; readonly url: string; readonly password?: string; readonly mime: string }

function mediaTarget(item: MediaItem, session: MountedSession): MediaTarget | undefined {
  const uri = item.uri

  if (!uri) return undefined
  const hash = mediaHashFromUri(uri)

  if (hash) return { type: "media", hash, api: session.server.client, mime: item.mime }
  if (uri.startsWith("/")) {
    return {
      type: "path",
      url: resolveAssetUrl(uri, session.server.url),
      password: session.server.password,
      mime: item.mime,
    }
  }
  if (uri.startsWith("data:") || uri.startsWith("blob:") || /^https?:/i.test(uri)) return { type: "direct", uri }

  return undefined
}

function sameTarget(a: MediaTarget | undefined, b: MediaTarget | undefined) {
  if (!a || !b) return a === b
  if (a.type !== b.type) return false
  if (a.type === "direct" && b.type === "direct") return a.uri === b.uri
  if (a.type === "media" && b.type === "media") return a.hash === b.hash && a.api === b.api && a.mime === b.mime
  if (a.type === "path" && b.type === "path") return a.url === b.url && a.password === b.password && a.mime === b.mime

  return false
}

function MediaSource(props: {
  session: MountedSession
  item: MediaItem
  children: (state: { readonly src: string | undefined; readonly failed: boolean }) => JSX.Element
}) {
  const ctx = usePlugin<typeof definition>()
  const [loaded, setLoaded] = createSignal<string>()
  const [failed, setFailed] = createSignal(false)
  const target = createMemo(() => mediaTarget(props.item, props.session))

  // Resolves `media:<hash>` and server-relative asset paths to object URLs; the URL lives with the target.
  createKeyed(
    target,
    (current) => {
      setLoaded(undefined)
      setFailed(false)

      if (!current || current.type === "direct") return
      const controller = new AbortController()
      let objectURL: string | undefined

      const load = async () => {
        if (current.type === "media") {
          const bytes = await current.api.experimental.media.get(
            { hash: current.hash },
            { signal: AbortSignal.any([ctx.signal, controller.signal]) },
          )

          return new Blob([new Uint8Array(bytes)], { type: current.mime || "application/octet-stream" })
        }
        const headers: Record<string, string> = {}
        if (current.password) headers.authorization = `Basic ${btoa(`coderrupee:${current.password}`)}`
        const response = await fetch(current.url, { headers, signal: AbortSignal.any([ctx.signal, controller.signal]) })

        if (!response.ok) throw new Error(`HTTP ${response.status}`)

        return new Blob([await response.arrayBuffer()], { type: current.mime || "application/octet-stream" })
      }

      void load().then(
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
    },
    { equals: sameTarget },
  )

  const src = () => {
    const current = target()

    if (!current) return undefined
    if (current.type === "direct") return current.uri

    return loaded()
  }

  return <>{props.children({ src: src(), failed: failed() })}</>
}

function jumpToTurn(turnID: string) {
  const anchor = turnAnchor(turnID)
  const element = document.getElementById(anchor)

  if (element) element.scrollIntoView({ block: "start", behavior: "smooth" })
  if (window.location.hash !== `#${anchor}`) window.location.hash = anchor
}

export default function MediaPanel(props: { session: MountedSession }) {
  const ctx = usePlugin<typeof definition>()
  const [filter, setFilter] = createSignal<MediaFilter>("all")

  const messages = createMemo(() =>
    props.session.id ? props.session.server.data.session.message.list(props.session.id) : [],
  )

  const assets = createLatest(
    () => {
      const id = props.session.id

      if (!id || !props.session.server.connected) return undefined
      const server = props.session.server

      return { id, url: server.url, password: server.password, directory: props.session.directory }
    },
    (input, signal) =>
      fetchSessionAssets({
        sessionID: input.id,
        baseUrl: input.url,
        password: input.password,
        directory: input.directory,
        signal,
      }),
  )

  const items = createMemo(() => {
    const result: SessionAssetFetchResult | undefined = assets.latest
    const list = result?.status === "ok" ? result.assets : []

    return collectSessionMedia(messages(), list)
  })

  const visible = createMemo(() => filterMedia(items(), filter()))

  return (
    <div class="flex h-full min-h-0 flex-col" data-slot="session-media-gallery">
      <div class="flex shrink-0 flex-wrap items-center gap-1 border-b-[0.5px] border-v2-border-border-muted px-3 py-2">
        <For each={MEDIA_FILTERS}>
          {(value) => (
            <button
              type="button"
              class="rounded px-2 py-1 text-[12px] font-[440] text-v2-text-text-muted hover:bg-surface-raised-base hover:text-v2-text-text-base aria-pressed:bg-surface-raised-base aria-pressed:text-v2-text-text-base"
              aria-pressed={filter() === value}
              onClick={() => setFilter(value)}
            >
              {ctx.t(`filter.${value}`)}
            </button>
          )}
        </For>
      </div>
      <Show when={assets.latest?.status === "unsupported"}>
        <div class="shrink-0 px-3 py-2 text-[11px] text-v2-text-text-faint" role="status">
          {ctx.t("assets.unsupported")}
        </div>
      </Show>
      <div class="min-h-0 flex-1 overflow-y-auto p-3" data-scrollable>
        <Show
          when={visible().length > 0}
          fallback={
            <div class="flex flex-col items-center gap-1 px-4 py-10 text-center">
              <div class="text-[13px] font-[530] text-v2-text-text-base">{ctx.t("empty.title")}</div>
              <div class="text-[12px] text-v2-text-text-muted">{ctx.t("empty.description")}</div>
            </div>
          }
        >
          <div class="flex flex-col gap-2">
            <For each={visible()}>
              {(item) => (
                <article
                  class="flex flex-col gap-2 rounded-lg border border-v2-border-border-muted bg-v2-background-bg-layer-01 p-2"
                  data-media-kind={item.kind}
                >
                  <MediaSource session={props.session} item={item}>
                    {(media) => (
                      <Switch
                        fallback={
                          <MediaFallback
                            kind={item.kind}
                            failed={media.failed}
                            label={ctx.t("load.failed")}
                          />
                        }
                      >
                        <Match when={item.kind === "image"}>
                          <Show
                            when={media.src}
                            fallback={
                              <MediaFallback
                                kind={item.kind}
                                failed={media.failed}
                                label={ctx.t("load.failed")}
                              />
                            }
                          >
                            {(src) => (
                              <img src={src()} alt={item.name} class="max-h-48 w-full rounded object-contain" loading="lazy" />
                            )}
                          </Show>
                        </Match>
                        <Match when={item.kind === "audio"}>
                          <Show
                            when={media.src}
                            fallback={
                              <MediaFallback
                                kind={item.kind}
                                failed={media.failed}
                                label={ctx.t("load.failed")}
                              />
                            }
                          >
                            {(src) => <audio controls src={src()} class="w-full" preload="metadata" />}
                          </Show>
                        </Match>
                        <Match when={item.kind === "video"}>
                          <Show
                            when={media.src}
                            fallback={
                              <MediaFallback
                                kind={item.kind}
                                failed={media.failed}
                                label={ctx.t("load.failed")}
                              />
                            }
                          >
                            {(src) => <video controls src={src()} class="max-h-48 w-full rounded" preload="metadata" />}
                          </Show>
                        </Match>
                        <Match when={item.kind === "document"}>
                          <Show
                            when={media.src}
                            fallback={
                              <MediaFallback
                                kind={item.kind}
                                failed={media.failed}
                                label={ctx.t("load.failed")}
                              />
                            }
                          >
                            {(src) => (
                              <a
                                href={src()}
                                download={item.name}
                                target="_blank"
                                rel="noreferrer"
                                class="flex h-16 items-center justify-center rounded bg-v2-background-bg-base text-[12px] font-[530] text-v2-text-text-base hover:bg-surface-raised-base"
                              >
                                {ctx.t("open")}
                              </a>
                            )}
                          </Show>
                        </Match>
                      </Switch>
                    )}
                  </MediaSource>
                  <div class="flex min-w-0 items-start justify-between gap-2">
                    <div class="min-w-0">
                      <div class="truncate text-[12px] font-[530] text-v2-text-text-base" title={item.name}>
                        {item.name}
                      </div>
                      <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-v2-text-text-faint">
                        <span>{ctx.t(`kind.${item.kind}`)}</span>
                        <span>{ctx.t(`source.${item.source}`)}</span>
                        <Show when={item.description}>
                          {(description) => <span class="truncate">{description()}</span>}
                        </Show>
                        <Show when={item.bytes !== undefined}>
                          <span>{Math.max(1, Math.round((item.bytes ?? 0) / 1024))} KB</span>
                        </Show>
                      </div>
                    </div>
                    <Show when={item.turnID}>
                      {(turnID) => (
                        <button
                          type="button"
                          class="shrink-0 rounded px-1.5 py-0.5 text-[11px] text-v2-text-text-muted hover:bg-surface-raised-base hover:text-v2-text-text-base"
                          onClick={() => jumpToTurn(turnID())}
                        >
                          {ctx.t("jump")}
                        </button>
                      )}
                    </Show>
                  </div>
                </article>
              )}
            </For>
          </div>
        </Show>
      </div>
    </div>
  )
}

function MediaFallback(props: { kind: MediaItem["kind"]; failed: boolean; label: string }) {
  if (props.failed) {
    return (
      <div class="flex h-16 items-center justify-center rounded bg-v2-background-bg-base px-2 text-center text-[11px] text-v2-text-text-faint">
        {props.label}
      </div>
    )
  }

  return <MediaIcon kind={props.kind} />
}

function MediaIcon(props: { kind: MediaItem["kind"] }) {
  const name = () =>
    props.kind === "audio"
      ? "outline-wave-audio"
      : props.kind === "video"
        ? "outline-video"
        : props.kind === "image"
          ? "photo"
          : "file-document"

  return (
    <div class="flex h-16 items-center justify-center rounded bg-v2-background-bg-base text-v2-icon-icon-muted">
      <IconFallback name={name()} />
    </div>
  )
}

function IconFallback(props: { name: "outline-wave-audio" | "outline-video" | "photo" | "file-document" }) {
  const ctx = usePlugin<typeof definition>()

  // oxlint-disable-next-line typescript-eslint/unbound-method -- SDK UI components are standalone functions on the context.
  return <ctx.ui.Icon name={props.name} size="large" />
}
