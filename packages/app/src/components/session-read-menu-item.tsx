import { Show } from "solid-js"
import { MenuV2 } from "@coderrupee/ui/v2/menu-v2"
import { useLanguage } from "@/context/language"
import { useNotification } from "@/context/notification"
import type { ServerConnection } from "@/context/server"
import type { Session } from "@coderrupee/sdk/v2"
import { useSessionTabAvatarState } from "@/pages/layout/project-avatar-state"

export function SessionReadMenuItem(props: {
  server: ServerConnection.Key
  directory: string
  sessionId: string
  session: () => Session | undefined
}) {
  const language = useLanguage()
  const notification = useNotification()
  const status = useSessionTabAvatarState(() => props.server, () => props.directory, () => props.sessionId)
  const ready = () => notification.ensureServerState(props.server).ready()

  const select = () => {
    // The per-server state directly: the tab's server may not be the active one.
    const server = notification.ensureServerState(props.server)
    if (status.unread()) server.session.markRead(props.sessionId)
    else server.session.markUnread(props.sessionId)
  }

  // The fork has no session idle watermark, so every non-working, non-attention session may be toggled.
  return (
    <Show when={props.session() && ready() && !status.loading() && !status.attention()}>
      <MenuV2.Item onSelect={select}>
        {language.t(status.unread() ? "session.markRead" : "session.markUnread")}
      </MenuV2.Item>
    </Show>
  )
}
