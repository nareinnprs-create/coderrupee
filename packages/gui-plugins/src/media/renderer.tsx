import { lazy, onCleanup, Suspense } from "solid-js"
import { Command, usePanel, type PanelTab, type Plugin } from "@coderrupee/plugin/gui"
import { BuiltinPanel, onIdle } from "@coderrupee/plugin/gui/builtin"

const setup: Plugin.Setup = (ctx) => {
  const MediaPanel = lazy(() => import("./panel"))
  onCleanup(onIdle(() => void MediaPanel.preload()))

  const open = () => {
    const session = ctx.sessions.current()

    if (session) ctx.layout.open(`${ctx.id}:gallery`, session)
  }

  ctx.add(
    Command,
    (): Command | undefined => {
      if (!ctx.sessions.current()) return undefined

      return {
        id: "open",
        title: ctx.t("command.open"),
        description: ctx.t("command.description"),
        group: ctx.t("command.category.view"),
        slash: { name: "media" },
        run: open,
      }
    },
  )

  const tab: PanelTab = {
    id: "gallery",
    get title() {
      return ctx.t("tab.title")
    },
    label: () => (
      <div class="flex items-center gap-1.5">
        {/* oxlint-disable-next-line typescript-eslint/unbound-method -- SDK UI components are standalone functions on the context. */}
        <ctx.ui.Icon name="file-document" size="small" />
        <span class="truncate">{ctx.t("tab.title")}</span>
      </div>
    ),
  }

  ctx.add(BuiltinPanel, {
    id: "gallery",
    region: "side",
    mobile: { get title() { return ctx.t("mobile.title") }, order: 55, kind: "menu", icon: "file-document" },
    list: (input) => (input.open.includes("gallery") ? [tab] : []),
    render: (props) => {
      usePanel()

      return (
        <Suspense>
          <MediaPanel session={props.session} />
        </Suspense>
      )
    },
  })
}

export default setup
