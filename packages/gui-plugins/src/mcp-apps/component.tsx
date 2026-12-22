import { onCleanup, onMount, Show } from "solid-js"
import { usePlugin } from "@coderrupee/plugin/gui"
import type definition from "./index"
import { createMcpAppBridge, type McpAppMessage, type McpAppModelContext } from "./bridge"
import { MCP_APP_METHODS, type JsonValue, type McpAppCsp, type McpAppDisplayMode } from "./protocol"

/** Sandboxed MCP App view: the app's HTML runs in an iframe with only `allow-scripts` (no same-origin, forms or
 * popups) and every device permission denied. It talks to the host only through the validated `ui://` bridge. */
export default function McpAppView(props: {
  readonly enabled: boolean
  readonly resourceUri: string
  readonly html: string
  readonly csp?: McpAppCsp
  readonly title?: string
  readonly onOpenLink?: (url: string) => void
  readonly onMessage?: (message: McpAppMessage) => void
  readonly onUpdateModelContext?: (context: McpAppModelContext) => void
  readonly onReadResource?: (uri: string) => Promise<JsonValue>
}) {
  const ctx = usePlugin<typeof definition>()
  const displayMode = (): McpAppDisplayMode => "inline"
  let frame: HTMLIFrameElement | undefined

  const hostContext = () => ({
    theme: ctx.appearance.mode(),
    locale: ctx.locale.locale(),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  })

  const bridge = createMcpAppBridge({
    target: () => frame?.contentWindow,
    post: (message) => frame?.contentWindow?.postMessage(message, "*"),
    hostContext: hostContext(),
    csp: props.csp,
    onOpenLink: props.onOpenLink,
    onMessage: props.onMessage,
    onUpdateModelContext: props.onUpdateModelContext,
    onReadResource: props.onReadResource,
  })

  onMount(() => {
    const listener = (event: MessageEvent) => {
      void bridge.receive({ origin: event.origin, source: event.source, data: event.data })
    }

    window.addEventListener("message", listener)
    onCleanup(() => {
      window.removeEventListener("message", listener)
      bridge.dispose()
    })
  })

  return (
    <Show
      when={props.enabled}
      fallback={
        <div class="flex h-full items-center justify-center p-4 text-center text-[12px] text-v2-text-text-muted">
          {ctx.t("disabled")}
        </div>
      }
    >
      <div
        data-component="mcp-app"
        data-display-mode={displayMode()}
        class="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-v2-background-bg-base"
      >
        <iframe
          ref={frame}
          class="size-full min-h-0 flex-1 border-0 bg-white"
          title={props.title ?? props.resourceUri}
          sandbox="allow-scripts"
          referrerpolicy="no-referrer"
          allow="camera 'none'; microphone 'none'; geolocation 'none'; display-capture 'none'; clipboard-read 'none'; clipboard-write 'none'; usb 'none'; serial 'none'; hid 'none'; bluetooth 'none'"
          srcdoc={props.html}
          onLoad={() => bridge.notify(MCP_APP_METHODS.hostContextChanged, hostContext())}
        />
      </div>
    </Show>
  )
}
