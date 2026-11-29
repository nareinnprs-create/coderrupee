import { Component, createMemo, Show } from "solid-js"
import { createResource } from "solid-js"
import { useParams } from "@solidjs/router"
import { useSDK } from "@/context/sdk"
import { useServer } from "@/context/server"
import { useLanguage } from "@/context/language"
import { Dialog, DialogHeader, DialogTitleGroup } from "@coderrupee/ui/dialog"
import { List } from "@coderrupee/ui/list"
import { authTokenFromCredentials } from "@/utils/server"

type Marker = { id: string; messageID: string; created: number }

// One-click revert: restoring a checkpoint stages the session boundary back to the
// marker's message and applies the file changes, exactly like /undo does. The
// checkpoint routes are not on the vendored client yet, so they go through fetch.
export const DialogCheckpoints: Component = () => {
  const params = useParams()
  const sdk = useSDK()
  const server = useServer()
  const language = useLanguage()
  const sessionID = params.id

  const base = () => server.current?.http
  const headers = (): HeadersInit => {
    const conn = base()
    if (!conn?.password) return {}
    return { Authorization: `Basic ${authTokenFromCredentials({ username: conn.username, password: conn.password })}` }
  }

  const [checkpoints, { refetch }] = createResource(async () => {
    if (!sessionID) return []
    const conn = base()
    if (!conn) return []
    const response = await fetch(`${conn.url}/api/session/${encodeURIComponent(sessionID)}/checkpoint`, {
      headers: headers(),
    })
    if (!response.ok) throw new Error(String(response.status))
    const body = (await response.json()) as { data?: Marker[] }
    return body.data ?? []
  })

  const items = createMemo(() => (checkpoints() ?? []).slice().reverse())

  const restore = async (markerID: string) => {
    if (!sessionID) return
    const conn = base()
    if (!conn) return
    const response = await fetch(
      `${conn.url}/api/session/${encodeURIComponent(sessionID)}/checkpoint/${encodeURIComponent(markerID)}/restore`,
      {
        method: "POST",
        headers: { ...headers(), "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed: true }),
      },
    )
    if (!response.ok) throw new Error(String(response.status))
    await refetch()
  }

  return (
    <Dialog>
      <DialogHeader hideClose>
        <DialogTitleGroup
          title={language.t("dialog.checkpoints.title")}
          description={language.t("dialog.checkpoints.description", { count: items().length })}
        />
      </DialogHeader>
      <Show
        when={!checkpoints.error}
        fallback={<div class="px-6 py-8 text-14-regular text-text-weaker">{language.t("dialog.checkpoints.disabled")}</div>}
      >
        <List
          class="px-3"
          emptyMessage={language.t("dialog.checkpoints.empty")}
          key={(x) => x?.id ?? ""}
          items={items}
          filterKeys={["id"]}
          sortBy={(a, b) => b.created - a.created}
          onSelect={(item) => {
            if (item) void restore(item.id)
          }}
        >
          {(marker) => (
            <div class="w-full flex items-center justify-between gap-x-3">
              <div class="flex flex-col gap-0.5 min-w-0">
                <span class="text-14-medium truncate">{new Date(marker.created).toLocaleString()}</span>
                <span class="text-11-regular text-text-weaker truncate">{marker.messageID}</span>
              </div>
              <span class="text-12-regular text-text-weaker shrink-0">{language.t("dialog.checkpoints.restore")}</span>
            </div>
          )}
        </List>
      </Show>
    </Dialog>
  )
}
