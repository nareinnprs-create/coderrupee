import { lazy, onCleanup, Show, Suspense } from "solid-js"
import { Command, SettingsPage, usePlugin, type PanelTab, type Plugin } from "@coderrupee/plugin/gui"
import { BuiltinPanel, onIdle } from "@coderrupee/plugin/gui/builtin"
import type definition from "./index"

function Settings() {
  const ctx = usePlugin<typeof definition>()
  const ui = ctx.ui

  return (
    // oxlint-disable-next-line typescript-eslint/unbound-method -- SDK UI components are standalone functions on the context.
    <ui.SettingsLayout title={ctx.t("settings.title")}>
      {/* oxlint-disable-next-line typescript-eslint/unbound-method -- SDK UI components are standalone functions on the context. */}
      <ui.SettingsSection>
        {/* oxlint-disable-next-line typescript-eslint/unbound-method -- SDK UI components are standalone functions on the context. */}
        <ui.SettingsRow
          id="settings-mcp-apps"
          title={ctx.t("settings.enabled.title")}
          description={ctx.t("settings.enabled.description")}
        >
          {/* oxlint-disable-next-line typescript-eslint/unbound-method -- SDK UI components are standalone functions on the context. */}
          <ui.Switch
            checked={ctx.stores.config.value.enabled}
            label={ctx.t("settings.enabled.title")}
            hideLabel
            onChange={(checked) =>
              ctx.stores.config.update((draft) => {
                draft.enabled = checked
              })
            }
          />
          {/* oxlint-disable-next-line typescript-eslint/unbound-method -- SDK UI components are standalone functions on the context. */}
        </ui.SettingsRow>
        {/* oxlint-disable-next-line typescript-eslint/unbound-method -- SDK UI components are standalone functions on the context. */}
      </ui.SettingsSection>
      {/* oxlint-disable-next-line typescript-eslint/unbound-method -- SDK UI components are standalone functions on the context. */}
    </ui.SettingsLayout>
  )
}

const setup: Plugin.Setup<typeof definition> = (ctx) => {
  const McpAppsPanel = lazy(() => import("./panel"))
  onCleanup(onIdle(() => void McpAppsPanel.preload()))

  ctx.add(SettingsPage, {
    id: "mcp-apps",
    icon: "puzzle",
    get title() {
      return ctx.t("settings.title")
    },
    get entries() {
      return [
        {
          id: "settings-mcp-apps",
          title: ctx.t("settings.enabled.title"),
          keywords: "mcp apps ui resource iframe interactive",
        },
      ]
    },
    render: () => <Settings />,
  })

  ctx.add(Command, (): Command | undefined => {
    if (!ctx.stores.config.value.enabled || !ctx.sessions.current()) return undefined

    return {
      id: "open",
      title: ctx.t("command.open"),
      group: ctx.t("command.category.view"),
      run: () => {
        const session = ctx.sessions.current()

        if (session) ctx.layout.open(`${ctx.id}:apps`, session)
      },
    }
  })

  const tab: PanelTab = {
    id: "apps",
    get title() {
      return ctx.t("tab.title")
    },
  }

  ctx.add(BuiltinPanel, {
    id: "apps",
    region: "side",
    mobile: { get title() { return ctx.t("mobile.title") }, order: 56, kind: "menu", icon: "puzzle" },
    list: (input) => (ctx.stores.config.value.enabled && input.open.includes("apps") ? [tab] : []),
    render: (props) => (
      <Show
        when={ctx.stores.config.value.enabled}
        fallback={<div class="p-4 text-[12px] text-v2-text-text-muted">{ctx.t("disabled")}</div>}
      >
        <Suspense>
          <McpAppsPanel session={props.session} />
        </Suspense>
      </Show>
    ),
  })
}

export default setup
