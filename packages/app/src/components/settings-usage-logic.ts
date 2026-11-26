export type UsageSession = {
  id: string
  title: string
  cost?: number
  time: { created: number }
}

export type UsageOutcomes = { completed: number; failed: number }

/** Session costs grouped by day, oldest first — the cost trend. */
export function costByDay(sessions: readonly UsageSession[]) {
  const totals = new Map<string, number>()
  for (const session of sessions) {
    const date = new Date(session.time.created).toISOString().slice(0, 10)
    totals.set(date, (totals.get(date) ?? 0) + (session.cost ?? 0))
  }
  return [...totals.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, cost]) => ({ date, cost }))
    .slice(-14)
}

export function successRate(outcomes: UsageOutcomes) {
  const total = outcomes.completed + outcomes.failed
  if (total === 0) return undefined
  return outcomes.completed / total
}

export function formatUsd(value: number) {
  return `$${value.toFixed(2)}`
}

export function formatTokens(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`
  return String(value)
}
