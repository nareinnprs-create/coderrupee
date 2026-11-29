import { Component, createMemo, For, Show } from "solid-js"
import { useSync } from "@/context/sync"
import { useLanguage } from "@/context/language"
import { Dialog, DialogHeader, DialogTitleGroup } from "@coderrupee/ui/dialog"

// Lists the slash commands delivered through shared/team config: the names defined in
// the config `command` map, described from the loaded command catalog when available.
export const DialogTeamCommands: Component = () => {
  const sync = useSync()
  const language = useLanguage()

  const items = createMemo(() => {
    const configured = sync().data.config.command ?? {}
    const described = new Map((sync().data.command ?? []).map((command) => [command.name, command.description]))
    return Object.entries(configured)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, entry]) => ({ name, description: entry.description ?? described.get(name) }))
  })

  return (
    <Dialog>
      <DialogHeader hideClose>
        <DialogTitleGroup
          title={language.t("dialog.teamCommands.title")}
          description={language.t("dialog.teamCommands.description", { count: items().length })}
        />
      </DialogHeader>
      <Show
        when={items().length > 0}
        fallback={<div class="px-6 py-8 text-14-regular text-text-weaker">{language.t("dialog.teamCommands.empty")}</div>}
      >
        <ul class="px-3 py-2 max-h-[400px] overflow-y-auto">
          <For each={items()}>
            {(command) => (
              <li class="flex items-center justify-between gap-x-3 px-2.5 py-1.5">
                <span class="text-14-medium truncate">/{command.name}</span>
                <span class="text-13-regular text-text-weaker truncate">{command.description}</span>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </Dialog>
  )
}
