import { createMemo, For, Show } from "solid-js"
import { Icon } from "@coderrupee/ui/icon"
import { usePlugin, type BackgroundTask, type MountedSession } from "@coderrupee/plugin/gui"

/** The routed session's subagents, each row opening the agent's own session once it exists. */
export default function SwarmPanel(props: { session: MountedSession }) {
  const ctx = usePlugin()
  const agents = createMemo(() => props.session.subagents)

  const open = (agent: BackgroundTask) => {
    if (agent.session) ctx.tabs.open({ server: props.session.server.id, id: agent.session }, { focus: true })
  }

  return (
    <div class="flex h-full min-h-0 flex-col bg-v2-background-bg-base" data-slot="session-swarm-panel">
      <div class="flex items-baseline justify-between gap-2 px-4 pt-4 pb-2">
        <span class="text-13-medium text-text-strong">{ctx.t("tab.title")}</span>
        <Show when={agents().length > 0}>
          <span class="text-12-regular text-text-weak">{ctx.plural("menu.count", agents().length)}</span>
        </Show>
      </div>
      <div class="min-h-0 flex-1 overflow-y-auto px-2 pb-4" data-scrollable>
        <Show
          when={agents().length > 0}
          fallback={
            <div class="flex flex-col gap-1 px-2 pt-6">
              <span class="text-13-regular text-text-strong">{ctx.t("empty.title")}</span>
              <span class="text-12-regular text-text-weak">{ctx.t("empty.description")}</span>
            </div>
          }
        >
          <For each={agents()}>
            {(agent) => (
              <button
                type="button"
                class="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left hover:bg-v2-background-bg-layer-01 disabled:cursor-default disabled:hover:bg-transparent"
                disabled={!agent.session}
                onClick={() => open(agent)}
              >
                <Icon name="outline-worktree" size="small" class="mt-0.5 shrink-0 text-text-weak" />
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-13-regular text-text-strong">{agent.label}</span>
                  <Show when={agent.agent}>
                    <span class="block truncate text-12-regular text-text-weak">{agent.agent}</span>
                  </Show>
                </span>
              </button>
            )}
          </For>
        </Show>
      </div>
    </div>
  )
}
