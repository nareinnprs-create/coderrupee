import { lazy, onCleanup, Suspense } from "solid-js"
import { Icon } from "@coderrupee/ui/icon"
import { Command, MenuItem, type Plugin } from "@coderrupee/plugin/gui"
import { BuiltinPanel, onIdle, type BuiltinPanelTab } from "@coderrupee/plugin/gui/builtin"
import type Swarm from "./index"

const TAB = "main"
const KEY = `swarm:${TAB}`

/**
 * The session's subagents in the side region: every agent it runs, including the ones whose call still blocks the
 * run, each opening the agent's own session. The panel lists while it is open; the + menu shows how many run.
 */
const setup: Plugin.Setup<typeof Swarm> = (ctx) => {
  const layout = ctx.layout
  const sessions = ctx.sessions
  const SwarmPanel = lazy(() => import("./panel"))
  onCleanup(onIdle(() => void SwarmPanel.preload()))

  const count = () => sessions.current()?.subagents.length ?? 0

  const show = () => {
    const session = sessions.current()

    if (session && !layout.narrow()) layout.open(KEY, session, { tab: "select" })
  }

  // One tab object for every session, so a session switch never renders its trigger again.
  const tab: BuiltinPanelTab = {
    id: TAB,
    get title() {
      return ctx.t("tab.title")
    },
    label: () => (
      <div class="flex items-center gap-1.5">
        <Icon name="outline-worktree" size="small" />
        <span>{tab.title}</span>
      </div>
    ),
  }

  ctx.add(BuiltinPanel, {
    id: "main",
    region: "side",
    width: "narrow",
    list: (input) => (!layout.narrow() && input.open.includes(TAB) ? [tab] : []),
    render: (props) => (
      <Suspense>
        <SwarmPanel session={props.session} />
      </Suspense>
    ),
  })

  ctx.add(
    Command,
    (): Command => ({
      id: "open",
      title: ctx.t("command.open"),
      group: ctx.t("command.category.view"),
      enabled: !!sessions.current() && !layout.narrow(),
      run: show,
    }),
  )

  ctx.add(MenuItem, (): MenuItem | undefined => {
    const session = sessions.current()

    if (!session || layout.narrow()) return undefined

    return {
      menu: "session.panel",
      id: "open",
      title: ctx.t("tab.title"),
      opened: layout.state(KEY, session) !== "closed",
      description: count() > 0 ? ctx.plural("menu.count", count()) : undefined,
      icon: "outline-worktree",
      order: 20,
      run: show,
    }
  })
}

export default setup
