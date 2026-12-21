import { lazy, onCleanup, Suspense } from "solid-js"
import { Command, SettingsPage, type Plugin } from "@coderrupee/plugin/gui"
import { onIdle } from "@coderrupee/plugin/gui/builtin"

const setup: Plugin.Setup = (ctx) => {
  const Page = lazy(() => import("./page"))
  onCleanup(onIdle(() => void Page.preload()))

  const local = () =>
    ctx.servers
      .list()
      .map((id) => ctx.servers.get(id))
      .find((server) => server?.builtin || server?.local)

  ctx.add(SettingsPage, {
    id: "push",
    icon: "notifications",
    get title() {
      return ctx.t("title")
    },
    get entries() {
      return [
        {
          id: "settings-push",
          title: ctx.t("title"),
          description: ctx.t("description"),
          keywords: "push notifications devices bell pause relay",
        },
      ]
    },
    render: () => (
      <Suspense>
        <Page server={local} />
      </Suspense>
    ),
  })

  ctx.add(Command, () => ({
    id: "open",
    title: ctx.t("command.title"),
    group: ctx.t("command.category"),
    run: () => ctx.layout.settings("push"),
  }))
}

export default setup
