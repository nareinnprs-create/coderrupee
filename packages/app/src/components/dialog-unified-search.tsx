import { For, Show, createEffect, createMemo, createResource, createSignal, on } from "solid-js"
import { useDialog } from "@coderrupee/ui/context/dialog"
import { Dialog, DialogBody } from "@coderrupee/ui/dialog"
import { Select } from "@coderrupee/ui/select"
import { TextInput } from "@coderrupee/ui/text-input"
import { displayName } from "@coderrupee/ui/project-avatar"
import { useLanguage } from "@/runtime/i18n/language"
import { useGlobal } from "@/runtime/server/runtime"
import { ServerConnection, useServers } from "@/runtime/server/registry"
import type { Project } from "@/runtime/server/types"
import { useTabs } from "@/shell/tabs/tabs"
import { commandPaletteOptions, useCommand } from "@/shell/commands/command"
import {
  createCommandPaletteCommandEntry,
  createKnownServerSessions,
  createServerSessionEntries,
  uniqueCommandPaletteEntries,
  type CommandPaletteEntry,
} from "@/shell/commands/palette"
import { matchesCommandPaletteEntry } from "@/shell/commands/search"
import { sessionMatchesProject } from "@/settings/unified-search"
import "@/shell/commands/dialog.css"

type UnifiedTab = "all" | "sessions" | "projects" | "commands"

type UnifiedResult =
  | { kind: "command"; id: string; title: string; description?: string; section: string; entry: CommandPaletteEntry }
  | { kind: "session"; id: string; title: string; description?: string; section: string; entry: CommandPaletteEntry }
  | { kind: "project"; id: string; title: string; description?: string; section: string; project: Project }

const TAB_IDS: readonly UnifiedTab[] = ["all", "sessions", "projects", "commands"]

export function DialogUnifiedSearch(props: { server?: ServerConnection.Any }) {
  const dialog = useDialog()
  const language = useLanguage()
  const global = useGlobal()
  const servers = useServers()
  const tabs = useTabs()
  const command = useCommand()

  const selectedServer =
    props.server ?? servers.visible.find((item) => servers.current(item)) ?? servers.visible[0]
  const serverKey = selectedServer ? ServerConnection.key(selectedServer) : ServerConnection.Key.make("none")
  const context = () => global.serverCtx(serverKey)

  const [query, setQuery] = createSignal("")
  const [tab, setTab] = createSignal<UnifiedTab>("all")
  const [selectedProject, setSelectedProject] = createSignal<Project>()
  const [active, setActive] = createSignal(0)

  const sessions = createServerSessionEntries({
    server: serverKey,
    known: createKnownServerSessions(context),
    apply: (items) => context()?.data.session.apply(items) ?? items,
    projects: () => context()?.projects.list() ?? [],
    load: (search, signal) =>
      context()?.sdk.api.session.list({ parentID: null, search, archived: false, limit: 50 }, { signal }) ??
      Promise.resolve({ data: [] }),
    get: (sessionID, signal) =>
      context()?.sdk.api.session.get({ sessionID }, { signal }) ??
      Promise.reject(new Error(`Server ${serverKey} is unavailable`)),
    untitled: () => language.t("command.session.new"),
    category: () => language.t("unifiedSearch.tab.sessions"),
    recentCategory: () => language.t("palette.group.recentSessions"),
  })

  const [remote] = createResource(
    () => query().trim(),
    async (value): Promise<CommandPaletteEntry[]> => {
      if (!value || !context()) return []
      return sessions.search(value)
    },
    { initialValue: [] as CommandPaletteEntry[] },
  )

  const projects = createMemo(() => context()?.projects.list() ?? [])

  const commandResults = createMemo(() => {
    const value = query().trim()
    const section = language.t("palette.group.commands")

    return commandPaletteOptions(command.options)
      .filter((option) => option.id !== "search.unified")
      .map((option) => createCommandPaletteCommandEntry(option, section))
      .filter((entry) => matchesCommandPaletteEntry(entry, value))
      .slice(0, 60)
  })

  const sessionResults = createMemo(() => {
    const value = query().trim()
    const local = sessions.items(value)
    const loaded = value ? (remote() ?? []) : []
    const project = selectedProject()

    return uniqueCommandPaletteEntries([...local, ...loaded])
      .filter((entry) => matchesCommandPaletteEntry(entry, value) && sessionMatchesProject(entry, project))
      .slice(0, 60)
  })

  const projectResults = createMemo(() => {
    const value = query().trim().toLowerCase()

    return projects().filter((project) => {
      if (!value) return true

      return (
        displayName(project).toLowerCase().includes(value) ||
        project.worktree.toLowerCase().includes(value)
      )
    })
  })

  const results = createMemo<UnifiedResult[]>(() => {
    const projectItems: UnifiedResult[] = projectResults().map((project) => ({
      kind: "project",
      id: `project:${project.id}`,
      title: displayName(project),
      description: project.worktree,
      section: language.t("unifiedSearch.tab.projects"),
      project,
    }))
    const sessionItems: UnifiedResult[] = sessionResults().map((entry) => ({
      kind: "session",
      id: entry.id,
      title: entry.title,
      description: entry.description,
      section: language.t("unifiedSearch.tab.sessions"),
      entry,
    }))
    const commandItems: UnifiedResult[] = commandResults().map((entry) => ({
      kind: "command",
      id: entry.id,
      title: entry.title,
      description: entry.description,
      section: language.t("palette.group.commands"),
      entry,
    }))

    if (tab() === "projects") return projectItems
    if (tab() === "sessions") return sessionItems
    if (tab() === "commands") return commandItems

    return [...projectItems.slice(0, 5), ...sessionItems.slice(0, 10), ...commandItems.slice(0, 10)]
  })

  const activeResult = () => results()[Math.min(active(), Math.max(0, results().length - 1))]

  createEffect(
    on(
      () => [query(), tab(), selectedProject()?.id] as const,
      () => setActive(0),
      { defer: true },
    ),
  )

  const empty = () => {
    if (tab() === "sessions") return language.t("unifiedSearch.sessions.empty")
    if (tab() === "projects") return language.t("unifiedSearch.projects.empty")
    if (tab() === "commands") return language.t("unifiedSearch.commands.empty")

    return language.t("unifiedSearch.noResults")
  }

  const run = (result: UnifiedResult | undefined) => {
    if (!result) return

    if (result.kind === "project") {
      setSelectedProject(result.project)
      setTab("sessions")

      return
    }

    if (result.kind === "command") {
      dialog.close()
      void result.entry.option?.onSelect?.("palette")

      return
    }

    const entry = result.entry

    if (!entry.sessionID || !entry.server || !entry.directory) return
    const sessionID = entry.sessionID
    const server = entry.server
    global.serverCtx(server)?.projects.touch(entry.project?.worktree ?? entry.directory)
    tabs.select(tabs.addSessionTab({ server, sessionId: sessionID }))
    dialog.close()
  }

  const move = (delta: -1 | 1) => {
    const count = results().length

    if (count === 0) return
    setActive((index) => (index + delta + count) % count)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault()
      move(1)

      return
    }

    if (event.key === "ArrowUp") {
      event.preventDefault()
      move(-1)

      return
    }

    if (event.key === "Enter") {
      event.preventDefault()
      run(activeResult())

      return
    }

    if (event.key === "Escape") {
      event.preventDefault()
      dialog.close()
    }
  }

  const projectOptions = createMemo(() => [
    { id: "", name: language.t("unifiedSearch.project.all") },
    ...projects().map((project) => ({ id: project.id, name: displayName(project) })),
  ])

  return (
    <Dialog class="command-palette command-palette-compact" size="large" fit>
      <DialogBody class="command-palette-body" data-slot="unified-search">
        <div class="px-3 pt-3">
          <TextInput
            value={query()}
            autofocus
            autocomplete="off"
            spellcheck={false}
            appearance="large"
            aria-label={language.t("unifiedSearch.placeholder")}
            placeholder={language.t("unifiedSearch.placeholder")}
            onInput={(event) => setQuery(event.currentTarget.value)}
            onKeyDown={onKeyDown}
          />
        </div>
        <div class="flex flex-wrap items-center gap-2 px-3 pt-2">
          <div role="tablist" aria-label={language.t("unifiedSearch.title")} class="flex gap-1">
            <For each={TAB_IDS}>
              {(id) => (
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab() === id}
                  data-active={tab() === id ? "" : undefined}
                  class="rounded-md px-2 py-1 text-12-medium text-text-weak data-[active]:bg-v2-background-bg-layer-02 data-[active]:text-text-strong"
                  onClick={() => setTab(id)}
                >
                  {language.t(`unifiedSearch.tab.${id}`)}
                </button>
              )}
            </For>
          </div>
          <div class="ms-auto w-[200px]">
            <Select
              data-action="unified-search-project"
              aria-label={language.t("unifiedSearch.project.label")}
              options={projectOptions()}
              current={projectOptions().find((option) => option.id === (selectedProject()?.id ?? ""))}
              placement="bottom-end"
              gutter={6}
              value={(option) => option.id}
              label={(option) => option.name}
              onSelect={(option) => {
                if (!option) return
                setSelectedProject(projects().find((project) => project.id === option.id))
              }}
            />
          </div>
        </div>
        <div class="command-palette-scroll" role="listbox" aria-label={language.t("unifiedSearch.title")}>
          <Show
            when={results().length > 0}
            fallback={
              <div class="command-palette-state">
                {remote.loading ? language.t("common.loading") : empty()}
              </div>
            }
          >
            <For each={results()}>
              {(result, index) => (
                <>
                  <Show when={index() === 0 || results()[index() - 1]?.section !== result.section}>
                    <div class="command-palette-group-title">{result.section}</div>
                  </Show>
                  <button
                    type="button"
                    role="option"
                    aria-selected={index() === active()}
                    data-active={index() === active() ? "" : undefined}
                    class="command-palette-row group"
                    data-size="compact"
                    onMouseEnter={() => setActive(index())}
                    onClick={() => run(result)}
                  >
                    <div class="command-palette-row-main">
                      <div class="command-palette-row-text">
                        <span class="command-palette-title palette-menu-title" dir="auto">
                          {result.title}
                        </span>
                        <Show when={result.description}>
                          {(description) => (
                            <span class="command-palette-description" dir="auto">
                              {description()}
                            </span>
                          )}
                        </Show>
                      </div>
                    </div>
                  </button>
                </>
              )}
            </For>
          </Show>
        </div>
      </DialogBody>
    </Dialog>
  )
}
