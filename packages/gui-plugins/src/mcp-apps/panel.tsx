import { createMemo, createSignal, For, Show } from "solid-js"
import { createLatest, usePlugin, type MountedSession } from "@coderrupee/plugin/gui"
import McpAppView from "./component"
import type definition from "./index"
import { MCP_UI_RESOURCE_CONTRACT, readUiResource } from "./resource"

export default function McpAppsPanel(props: { session: MountedSession }) {
  const ctx = usePlugin<typeof definition>()
  const [selected, setSelected] = createSignal<string>()

  const resources = createMemo(() => {
    const ref = props.session.directory ? { directory: props.session.directory } : undefined

    return props.session.server.data.location.mcp.resource.list(ref) ?? []
  })

  const uiResources = createMemo(() => resources().filter((resource) => resource.uri.startsWith("ui://")))

  const reading = createLatest(
    () => {
      const uri = selected()

      if (!uri) return undefined
      const server = props.session.server

      return { uri, url: server.url, password: server.password, directory: props.session.directory }
    },
    (input, signal) =>
      readUiResource({
        uri: input.uri,
        baseUrl: input.url,
        password: input.password,
        directory: input.directory,
        signal,
      }),
  )

  const readError = () => {
    const result = reading.latest

    return result?.status === "error" ? result.message : ""
  }

  const readResource = async (uri: string) => {
    const result = await readUiResource({
      uri,
      baseUrl: props.session.server.url,
      password: props.session.server.password,
      directory: props.session.directory,
      signal: ctx.signal,
    })

    if (result.status === "error") throw new Error(result.message)
    if (result.status === "unsupported") throw new Error(ctx.t("resource.unsupported", { contract: MCP_UI_RESOURCE_CONTRACT.read }))
    if (!result.html) throw new Error(ctx.t("resource.noHtml"))

    return { contents: [{ type: "text", uri, mimeType: "text/html", text: result.html }] }
  }

  return (
    <div class="flex h-full min-h-0 flex-col" data-slot="mcp-apps-panel">
      <div class="min-h-0 flex-1 overflow-y-auto p-3" data-scrollable>
        <Show
          when={uiResources().length > 0}
          fallback={
            <div class="flex flex-col items-center gap-1 px-4 py-10 text-center">
              <div class="text-[13px] font-[530] text-v2-text-text-base">{ctx.t("empty.title")}</div>
              <div class="text-[12px] text-v2-text-text-muted">{ctx.t("empty.description")}</div>
            </div>
          }
        >
          <div class="flex flex-col gap-2">
            <For each={uiResources()}>
              {(resource) => (
                <button
                  type="button"
                  class="flex flex-col gap-0.5 rounded-lg border border-v2-border-border-muted bg-v2-background-bg-layer-01 p-2 text-start hover:bg-surface-raised-base"
                  aria-pressed={selected() === resource.uri}
                  onClick={() => setSelected(resource.uri)}
                >
                  <span class="truncate text-[12px] font-[530] text-v2-text-text-base">{resource.name}</span>
                  <span class="truncate font-mono text-[11px] text-v2-text-text-faint">{resource.uri}</span>
                  <Show when={resource.description}>
                    {(description) => <span class="text-[11px] text-v2-text-text-muted">{description()}</span>}
                  </Show>
                </button>
              )}
            </For>
          </div>
        </Show>
      </div>
      <Show when={selected()}>
        {(uri) => (
          <div class="flex h-[55%] min-h-0 shrink-0 flex-col border-t border-v2-border-border-muted">
            <Show
              when={reading.latest?.status === "ok" && reading.latest.html}
              fallback={
                <div class="flex h-full items-center justify-center p-4 text-center text-[12px] text-v2-text-text-muted">
                  <Show
                    when={reading.latest?.status === "unsupported"}
                    fallback={
                      <Show
                        when={reading.latest?.status === "error"}
                        fallback={
                          reading.loading ? (
                            // oxlint-disable-next-line typescript-eslint/unbound-method -- SDK UI components are standalone functions on the context.
                            <ctx.ui.Loader size="small" />
                          ) : (
                            <span>{ctx.t("resource.noHtml")}</span>
                          )
                        }
                      >
                        <span role="alert">{ctx.t("resource.error", { message: readError() })}</span>
                      </Show>
                    }
                  >
                    <span>
                      {ctx.t("resource.unsupported", {
                        contract: `${MCP_UI_RESOURCE_CONTRACT.read}; ${MCP_UI_RESOURCE_CONTRACT.experimental}`,
                      })}
                    </span>
                  </Show>
                </div>
              }
            >
              {(html) => (
                <McpAppView
                  enabled={ctx.stores.config.value.enabled}
                  resourceUri={uri()}
                  html={html()}
                  csp={reading.latest?.status === "ok" ? reading.latest.csp : undefined}
                  onOpenLink={(url) => ctx.system.openExternal(url)}
                  onMessage={(message) => ctx.screen.current()?.composer.insert(message.text)}
                  onReadResource={readResource}
                />
              )}
            </Show>
          </div>
        )}
      </Show>
    </div>
  )
}
