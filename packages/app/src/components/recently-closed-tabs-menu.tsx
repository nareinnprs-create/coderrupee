import { useQueries } from "@tanstack/solid-query"
import { createResizeObserver } from "@solid-primitives/resize-observer"
import { createMemo, For, Show, type JSX } from "solid-js"
import { createStore } from "solid-js/store"
import { IconButtonV2 } from "@coderrupee/ui/v2/icon-button-v2"
import { Icon as IconV2 } from "@coderrupee/ui/v2/icon"
import { MenuV2 } from "@coderrupee/ui/v2/menu-v2"
import { TextInputV2 } from "@coderrupee/ui/v2/text-input-v2"
import { TooltipV2 } from "@coderrupee/ui/v2/tooltip-v2"

import { loadHomeSessionIndex } from "@/context/global-sync/home-session-index"
import { useGlobal } from "@/context/global"
import { useLanguage } from "@/context/language"
import { ServerConnection } from "@/context/server"
import { sessionHasOpenTab, useTabs } from "@/context/tabs"
import { listClosedTabs, type ClosedTab } from "@/context/closed-tabs"
import { projectForSession, compareSessionTime } from "@/pages/layout/helpers"
import { SessionTabAvatarView } from "@/pages/layout/session-tab-avatar"
import { pathKey } from "@/utils/path-key"
import { sessionTitle } from "@/utils/session-title"
import "./recently-closed-tabs-menu.css"

export function RecentlyClosedTabsMenu(props: { onNewTab: () => void; tooltip?: JSX.Element }) {
  const language = useLanguage()
  const tabs = useTabs()
  const global = useGlobal()
  const [state, setState] = createStore({ query: "", open: false })
  let search: HTMLInputElement | undefined

  const serverCtx = (key: string) => {
    const conn = global.servers.list().find((item) => ServerConnection.key(item) === key)
    return conn ? global.ensureServerCtx(conn) : undefined
  }

  const title = (value: string | undefined) => sessionTitle(value) || language.t("session.tab.session")

  const recent = createMemo(() => {
    const query = state.query.trim().toLocaleLowerCase()

    return listClosedTabs(tabs.closed, tabs.store)
      .filter((entry) => entry.info?.prompted === true)
      .filter((entry) => {
        if (!query) return true
        const session = serverCtx(entry.tab.server)?.sync.session.peek(entry.tab.sessionId)

        return title(session?.title ?? entry.info?.title).toLocaleLowerCase().includes(query)
      })
      .slice(0, 10)
  })

  const servers = createMemo(() => global.servers.list())
  const sessionsQueries = useQueries(() => ({
    queries: servers().map((conn) => {
      const ctx = global.ensureServerCtx(conn)

      return {
        queryKey: ctx.sync.homeSessions.indexKey,
        enabled: state.open && recent().length < 10,
        queryFn: async ({ signal }: { signal: AbortSignal }) => {
          const cache = ctx.sync.homeSessions
          const eventSequence = cache.eventSequence()
          const index = await loadHomeSessionIndex(
            (input, options) => ctx.sdk.client.v2.session.list(input, options),
            eventSequence,
            signal,
          )
          cache.complete(eventSequence)
          return index
        },
        retry: false,
        staleTime: 30_000,
        refetchOnMount: true,
        refetchOnReconnect: true,
      }
    }),
  }))

  const other = createMemo(() => {
    if (!state.open || recent().length === 10) return []
    const query = state.query.trim().toLocaleLowerCase()

    return servers()
      .flatMap((conn, index) => {
        const server = ServerConnection.key(conn)
        const ctx = global.ensureServerCtx(conn)
        const sessions = ctx.sync.homeSessions.sessions(sessionsQueries[index]?.data, { sequence: 0, entries: [] })

        return sessions
          .filter((session) => !sessionHasOpenTab(tabs.store, server, session))
          .filter(
            (session) => !recent().some((entry) => entry.tab.server === server && entry.tab.sessionId === session.id),
          )
          .filter((session) => title(session.title).toLocaleLowerCase().includes(query))
          .map((session) => ({ server, ctx, session }))
      })
      .sort((a, b) => compareSessionTime(a.session, b.session))
      .slice(0, 10 - recent().length)
  })

  return (
    <MenuV2.Context modal={false} onOpenChange={(open) => setState({ open, query: "" })}>
      <TooltipV2 placement="bottom" value={props.tooltip}>
        <MenuV2.Context.Trigger
          as={IconButtonV2}
          type="button"
          variant="ghost-muted"
          size="large"
          class="shrink-0"
          icon={<IconV2 name="plus" />}
          onClick={props.onNewTab}
          aria-label={language.t("command.session.new")}
        />
      </TooltipV2>
      <MenuV2.Context.Portal>
        <MenuV2.Context.Content
          class="max-h-[66.667dvh] w-56 max-w-56 overflow-y-auto"
          onOpenAutoFocus={(event) => {
            event.preventDefault()
          }}
          onFocusIn={(event) => {
            if (event.target !== event.currentTarget) return
            // The menu defers its own autofocus; redirect only container focus, not item navigation.
            queueMicrotask(() => search?.focus())
          }}
        >
          <div class="recently-closed-search mx-1 mb-1" data-empty={!state.query}>
            <TextInputV2
              ref={search}
              type="search"
              dir="auto"
              leadingIcon={<IconV2 name="magnifying-glass" size="small" />}
              showClearButton
              onClearClick={() => {
                setState("query", "")
                search?.focus()
              }}
              aria-label={language.t("session.tabs.closed.search")}
              placeholder={language.t("session.tabs.closed.search")}
              spellcheck={false}
              autocomplete="off"
              value={state.query}
              onFocusIn={(event) => event.stopPropagation()}
              onInput={(event) => setState("query", event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape" || event.key === "ArrowDown" || event.key === "ArrowUp") return
                event.stopPropagation()
              }}
            />
          </div>
          <Show when={recent().length}>
            <MenuV2.Group>
              <MenuV2.GroupLabel>{language.t("home.recentlyClosed")}</MenuV2.GroupLabel>
              <For each={recent()}>
                {(entry) => (
                  <RecentlyClosedTabItem
                    entry={entry}
                    onSelect={() => tabs.reopenClosedTab(entry.tab, { append: true })}
                  />
                )}
              </For>
            </MenuV2.Group>
          </Show>
          <Show when={other().length}>
            <MenuV2.Group>
              <MenuV2.GroupLabel>{language.t("sidebar.project.recentSessions")}</MenuV2.GroupLabel>
              <For each={other()}>
                {(item) => (
                  <RecentlyClosedTabItem
                    entry={{
                      tab: { type: "session", server: item.server, sessionId: item.session.id },
                      info: { title: item.session.title, directory: item.session.directory },
                    }}
                    onSelect={() => {
                      item.ctx.sync.session.remember(item.session)
                      tabs.select(tabs.addSessionTab({ server: item.server, sessionId: item.session.id }))
                    }}
                  />
                )}
              </For>
            </MenuV2.Group>
          </Show>
          <Show when={!recent().length && !other().length}>
            <div
              role="status"
              class="px-3 py-2 text-[13px] leading-[var(--line-height-compact)] text-v2-text-text-faint"
            >
              {language.t(state.query.trim() ? "session.search.noResults" : "session.tabs.closed.empty")}
            </div>
          </Show>
        </MenuV2.Context.Content>
      </MenuV2.Context.Portal>
    </MenuV2.Context>
  )
}

function RecentlyClosedTabItem(props: { entry: Pick<ClosedTab, "tab" | "info">; onSelect: () => void }) {
  const language = useLanguage()
  const global = useGlobal()
  const [state, setState] = createStore({ truncated: false })
  const placement = language.direction() === "rtl" ? "left-start" : "right-start"

  const serverCtx = () => {
    const conn = global.servers.list().find((item) => ServerConnection.key(item) === props.entry.tab.server)
    return conn ? global.ensureServerCtx(conn) : undefined
  }
  const session = createMemo(() => serverCtx()?.sync.session.peek(props.entry.tab.sessionId))
  const directory = () => props.entry.info?.directory ?? session()?.directory ?? ""

  const project = createMemo(() => {
    const value = session()

    if (value) {
      const projects = serverCtx()?.projects.list()
      return projects ? projectForSession(value, projects) : undefined
    }

    if (!directory()) return

    const match = serverCtx()
      ?.projects.list()
      .find((item) => pathKey(item.worktree) === pathKey(directory()))
    return match ?? { worktree: directory(), expanded: false }
  })

  const title = () => sessionTitle(session()?.title ?? props.entry.info?.title) || language.t("session.tab.session")

  return (
    <MenuV2.Item class="max-w-56" onSelect={props.onSelect}>
      <span class="flex size-4 shrink-0 items-center justify-center">
        <SessionTabAvatarView project={project()} directory={directory()} unread={false} loading={false} />
      </span>
      <TooltipV2
        placement={placement}
        value={
          <bdi dir="auto">{title()}</bdi>
        }
        inactive={!state.truncated}
        class="min-w-0 flex-1"
        contentClass="max-w-[min(480px,calc(100vw-32px))] break-words"
      >
        <span
          ref={(element) =>
            createResizeObserver(element, () => setState("truncated", element.scrollWidth > element.clientWidth))
          }
          dir="auto"
          class="block min-w-0 truncate text-start"
        >
          {title()}
        </span>
      </TooltipV2>
    </MenuV2.Item>
  )
}
