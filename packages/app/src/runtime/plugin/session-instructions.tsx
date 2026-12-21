import { Panel, MenuItem, type PanelTab, type Plugin } from "@coderrupee/plugin/gui"
import { createSessionInstructionsApi, SessionInstructionsPanel } from "@coderrupee/session-ui/session-instructions"
import { useServerSDK } from "@/runtime/server/client"

function InstructionsPanel(props: { sessionID: string }) {
  const serverSDK = useServerSDK()
  const api = createSessionInstructionsApi(serverSDK.api)

  return (
    <div class="h-full overflow-y-auto p-4">
      <SessionInstructionsPanel sessionID={props.sessionID} api={api} />
    </div>
  )
}

const setup: Plugin.Setup = (ctx) => {
  ctx.add(MenuItem, (): MenuItem | undefined => {
    const session = ctx.sessions.current()

    if (!session) return undefined

    return {
      menu: "session.panel",
      id: "open",
      title: ctx.t("ui.sessionInstructions.title"),
      icon: "task",
      order: 40,
      opened: ctx.layout.state(`${ctx.id}:main`, session) !== "closed",
      run: () => {
        const current = ctx.sessions.current()

        if (current) ctx.layout.open(`${ctx.id}:main`, current)
      },
    }
  })

  const tab: PanelTab = {
    id: "main",
    get title() {
      return ctx.t("ui.sessionInstructions.title")
    },
  }

  ctx.add(Panel, {
    id: "main",
    region: "side",
    mobile: {
      get title() {
        return ctx.t("ui.sessionInstructions.title")
      },
      order: 50,
      kind: "menu",
      icon: "task",
    },
    list: (input) => (input.open.includes("main") ? [tab] : []),
    render: (props) => <InstructionsPanel sessionID={props.session.id ?? ""} />,
  })
}

export default setup
