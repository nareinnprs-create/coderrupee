import { For, Show, createMemo, createResource, createSignal, type Component } from "solid-js"
import { Switch } from "@coderrupee/ui/switch"
import { SettingsList } from "@/settings/list"
import { SettingsRow } from "@/settings/row"
import { useLanguage } from "@/runtime/i18n/language"
import { useServers } from "@/runtime/server/registry"
import { useServerCtx } from "@/runtime/server/runtime"
import type { ServerConnection } from "@/runtime/server/registry"

type StackKey = "ponytail" | "caveman" | "rtk" | "graphify"
type Stack = Partial<Record<StackKey, boolean>>

const ROWS: ReadonlyArray<{ key: StackKey; title: string; description: string }> = [
  { key: "ponytail", title: "settings.stack.ponytail.title", description: "settings.stack.ponytail.description" },
  { key: "caveman", title: "settings.stack.caveman.title", description: "settings.stack.caveman.description" },
  { key: "rtk", title: "settings.stack.rtk.title", description: "settings.stack.rtk.description" },
  { key: "graphify", title: "settings.stack.graphify.title", description: "settings.stack.graphify.description" },
]

// Every switch is off until the user turns it on; the write sends the whole object so one toggle never clears another.
// Settings > General is a client tab, so there is no ServerProvider above it: resolve the local server through the
// registry instead of useServerSDK(), and render nothing until its controller exists.
export const StackSection: Component = () => {
  const language = useLanguage()
  const servers = useServers()
  // The desktop's own server is a sidecar connection; anything else falls back to the first known server.
  const local = createMemo(
    () => servers.list.find((server: ServerConnection.Any) => server.type === "sidecar") ?? servers.list[0],
  )
  const ctx = useServerCtx(local)
  const sdk = () => ctx()?.sdk
  const [stack, setStack] = createSignal<Stack>({})

  createResource(sdk, async (client) => {
    const entries = await client.api.config.get().catch(() => [])
    // shortcut: the generated client types lag the config schema (the SDK generator fails on an unrelated
    // missing `V2Event` $ref), so read `stack` through a local shape until codegen is fixed.
    const stored = entries.flatMap((entry) =>
      entry.type === "document" ? [((entry.info as { stack?: Stack }).stack ?? undefined)] : [],
    )
    setStack(stored.filter((value): value is Stack => value !== undefined).at(-1) ?? {})
    return true
  })

  const write = async (key: StackKey, value: boolean) => {
    const next = { ...stack(), [key]: value }
    setStack(next)
    await sdk()?.api.experimental.config.update({ stack: next } as never).catch(() => undefined)
  }

  return (
    <Show when={sdk()}>
      <section class="settings-section" aria-label={language.t("settings.stack.title")}>
        <h3 class="settings-section-title">{language.t("settings.stack.title")}</h3>
        <SettingsList>
          <For each={ROWS}>
            {(row) => (
              <SettingsRow title={language.t(row.title)} description={language.t(row.description)}>
                <div data-action={`settings-stack-${row.key}`}>
                  <Switch checked={stack()[row.key] ?? false} onChange={(checked) => void write(row.key, checked)} />
                </div>
              </SettingsRow>
            )}
          </For>
        </SettingsList>
      </section>
    </Show>
  )
}
