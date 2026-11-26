import type { Session, SessionStatsInfo } from "@coderrupee/sdk/v2/client"
import { useParams } from "@solidjs/router"
import { type Component, For, Show, createMemo, createResource, createSignal } from "solid-js"
import { Button } from "@coderrupee/ui/button"
import { Tag } from "@coderrupee/ui/v2/badge-v2"
import { useServerSDK } from "@/context/server-sdk"
import { decode64 } from "@/utils/base64"
import { SettingsList } from "./settings-list"
import { costByDay, formatTokens, formatUsd, successRate, type UsageOutcomes, type UsageSession } from "./settings-usage-logic"

export const SettingsUsage: Component = () => {
  const sdk = useServerSDK()
  const directory = createMemo(() => decode64(useParams().dir))
  const [version, setVersion] = createSignal(0)

  const [data, { refetch }] = createResource(version, async () => {
    const [stats, sessions] = await Promise.all([
      sdk().client.v2.session.stats({ tools: "summary" }),
      sdk().client.session.list({ directory: directory(), roots: true, limit: 100 }),
    ])
    if (stats.error) throw stats.error
    if (sessions.error) throw sessions.error
    return {
      stats: stats.data!.data,
      sessions: (sessions.data ?? []) as Session[],
    }
  })

  const sessions = createMemo(() =>
    (data.latest?.sessions ?? [])
      .slice()
      .sort((a, b) => b.time.created - a.time.created),
  )
  const trend = createMemo(() => costByDay(sessions() as UsageSession[]))
  const maxDayCost = createMemo(() => Math.max(0.01, ...trend().map((day) => day.cost)))
  const rate = createMemo(() => successRate(data.latest?.stats.outcomes ?? { completed: 0, failed: 0 }))
  const toolTotals = createMemo(() => {
    const tools = data.latest?.stats.tools
    return tools?.mode === "none" ? undefined : tools?.totals
  })

  const Stat = (props: { label: string; value: string }) => (
    <div class="flex flex-col gap-1 min-w-28">
      <div class="text-12-regular text-text-weak">{props.label}</div>
      <div class="text-14-medium text-text-strong">{props.value}</div>
    </div>
  )

  return (
    <div class="flex flex-col h-full overflow-y-auto no-scrollbar px-4 pb-10 sm:px-10 sm:pb-10">
      <div class="sticky top-0 z-10 bg-[linear-gradient(to_bottom,var(--surface-stronger-non-alpha)_calc(100%_-_24px),transparent)]">
        <div class="flex items-center justify-between gap-4 pt-6 pb-8">
          <h2 class="text-16-medium text-text-strong">Usage</h2>
          <Button size="small" variant="secondary" onClick={() => { setVersion((value) => value + 1); refetch() }}>
            Refresh
          </Button>
        </div>
      </div>

      <div class="flex flex-col gap-8 w-full">
        <Show when={data.latest?.stats}>
          {(stats) => (
            <>
              <div class="flex flex-wrap gap-8">
                <Stat label="Sessions" value={String(stats().sessions)} />
                <Stat label="Prompts" value={String(stats().prompts)} />
                <Stat label="Steps" value={String(stats().steps)} />
                <Stat label="Cost" value={formatUsd(stats().cost)} />
                <Stat
                  label="Tokens"
                  value={formatTokens(stats().tokens.input + stats().tokens.output)}
                />
                <Show when={toolTotals()}>
                  {(totals) => <Stat label="Tool errors" value={String(totals().failed)} />}
                </Show>
                <Show when={rate()}>
                  {(value) => <Stat label="Session success" value={`${Math.round(value() * 100)}%`} />}
                </Show>
              </div>

              <div class="flex flex-col gap-2">
                <h3 class="text-14-medium text-text-strong">Cost trend</h3>
                <Show when={trend().length > 0} fallback={<div class="text-12-regular text-text-weak">No sessions yet.</div>}>
                  <div class="flex items-end gap-2 h-28">
                    <For each={trend()}>
                      {(day) => (
                        <div class="flex flex-col items-center gap-1 flex-1 min-w-0" title={`${day.date}: ${formatUsd(day.cost)}`}>
                          <div
                            class="w-full rounded-t bg-[var(--accent-color)]"
                            style={{ height: `${Math.max(4, (day.cost / maxDayCost()) * 80)}px` }}
                          />
                          <span class="text-10-regular text-text-weak truncate w-full text-center">{day.date.slice(5)}</span>
                        </div>
                      )}
                    </For>
                  </div>
                </Show>
              </div>
            </>
          )}
        </Show>

        <div class="flex flex-col gap-3">
          <h3 class="text-14-medium text-text-strong">Recent sessions</h3>
          <Show
            when={sessions().length > 0}
            fallback={
              <div class="text-12-regular text-text-weak">
                <Show when={!data.loading} fallback="Loading…">
                  No sessions yet.
                </Show>
              </div>
            }
          >
            <SettingsList>
              <For each={sessions()}>
                {(session) => (
                  <div class="flex flex-wrap items-center gap-4 py-3 border-b border-border-weak-base last:border-none sm:flex-nowrap">
                    <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span class="text-14-medium text-text-strong truncate">{session.title || session.id}</span>
                      <span class="text-12-regular text-text-weak">
                        {new Date(session.time.created).toLocaleString()}
                      </span>
                    </div>
                    <div class="flex items-center gap-2">
                      <Tag>{formatUsd(session.cost ?? 0)}</Tag>
                      <Tag>
                        {formatTokens((session.tokens?.input ?? 0) + (session.tokens?.output ?? 0))} tok
                      </Tag>
                    </div>
                  </div>
                )}
              </For>
            </SettingsList>
          </Show>
        </div>

        <Show when={data.error}>
          <div class="text-12-regular text-text-danger">{String(data.error)}</div>
        </Show>
      </div>
    </div>
  )
}
