export * as SessionBudget from "./budget"

import type { ConfigV1 } from "@coderrupee/core/v1/config/config"

/**
 * Pure cost-budget evaluation for the session budget guard (A3).
 *
 * The guard is entirely additive: when no `sessionMaxUsd` limit is configured,
 * `resolve` returns undefined and every caller must treat budget enforcement
 * as disabled. Defaults: warnAt 0.8, action "stop".
 */

export type BudgetLevel = "ok" | "warn" | "exceeded"

export type BudgetAction = "stop" | "warn-only"

/** The window a project allowance is measured over. */
export type BudgetPeriod = "day" | "week" | "month"

export interface BudgetLimits {
  sessionMaxUsd: number
  warnAt: number
}

export interface BudgetResolved {
  limits: BudgetLimits
  action: BudgetAction
}

/** A project's allowance, measured over one period. */
export interface ProjectBudgetResolved {
  limit: number
  warnAt: number
  action: BudgetAction
  period: BudgetPeriod
}

export interface BudgetEvaluation {
  level: BudgetLevel
  /** Present for warn and exceeded levels; states spent and limit. */
  message: string | undefined
}
export type BudgetConfig = ConfigV1.Info["budget"]

/** What the guard measures: one session's run, or a project's period. */
export type BudgetScope = "session" | "project"

const DEFAULT_WARN_AT = 0.8

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })

export function formatUsd(value: number): string {
  return usd.format(value)
}

/** Invalid or missing warnAt values fall back to the default instead of failing config load. */
export function normalizeWarnAt(warnAt: number | undefined): number {
  if (warnAt === undefined || !Number.isFinite(warnAt) || warnAt <= 0 || warnAt > 1) return DEFAULT_WARN_AT
  return warnAt
}

/**
 * Resolves the enforceable budget from config. Returns undefined when the guard
 * is disabled: no config, no limit, or a nonsensical limit (zero/negative/
 * non-finite) must never block a session.
 */
export function resolve(budget: BudgetConfig | undefined): BudgetResolved | undefined {
  const sessionMaxUsd = budget?.sessionMaxUsd
  if (sessionMaxUsd === undefined || !Number.isFinite(sessionMaxUsd) || sessionMaxUsd <= 0) return undefined
  return {
    limits: { sessionMaxUsd, warnAt: normalizeWarnAt(budget?.warnAt) },
    action: budget?.action === "warn-only" ? "warn-only" : "stop",
  }
}

/**
 * Resolves the project allowance. Disabled like the session one: no limit, or a nonsensical one, never blocks a run.
 */
export function resolveProject(budget: BudgetConfig | undefined): ProjectBudgetResolved | undefined {
  const limit = budget?.projectMaxUsd
  if (limit === undefined || !Number.isFinite(limit) || limit <= 0) return undefined

  return {
    limit,
    warnAt: normalizeWarnAt(budget?.warnAt),
    action: budget?.action === "warn-only" ? "warn-only" : "stop",
    period: budget?.period === "day" || budget?.period === "week" ? budget.period : "month",
  }
}

/**
 * The local start of the period containing `now`, as a timestamp. Weeks start on Monday.
 */
export function periodStart(period: BudgetPeriod, now: Date = new Date()): number {
  const start = new Date(now)

  start.setHours(0, 0, 0, 0)
  if (period === "month") start.setDate(1)
  // getDay() counts Sunday as 0, so Monday is one day back from Sunday.
  if (period === "week") start.setDate(start.getDate() - ((start.getDay() + 6) % 7))

  return start.getTime()
}

/** What a project spent since `since`, leaving out the session the guard is running in. */
export function sumSpend(rows: readonly { id: string; cost: number }[], exclude?: string): number {
  return rows.reduce((total, row) => (row.id === exclude ? total : total + (row.cost ?? 0)), 0)
}

/**
 * Evaluates spent against the limit. Boundary semantics: spent exactly at the
 * limit is exceeded; spent exactly at limit * warnAt is warn. Exceeded wins
 * over warn. Non-positive or non-finite spent is ok.
 */
export function evaluate(input: {
  spent: number
  limit: number
  warnAt: number
  scope?: BudgetScope
}): BudgetEvaluation {
  const { spent, limit, warnAt, scope = "session" } = input
  if (!Number.isFinite(spent) || spent <= 0) return { level: "ok", message: undefined }
  if (spent >= limit) return { level: "exceeded", message: formatExceeded(spent, limit, scope) }
  if (spent >= limit * warnAt) return { level: "warn", message: formatWarn(spent, limit, warnAt, scope) }
  return { level: "ok", message: undefined }
}

function scopeLabel(scope: BudgetScope) {
  return scope === "project" ? "Project" : "Session"
}

function formatExceeded(spent: number, limit: number, scope: BudgetScope): string {
  return `${scopeLabel(scope)} cost budget exceeded: spent ${formatUsd(spent)} of the ${formatUsd(limit)} limit.`
}

function formatWarn(spent: number, limit: number, warnAt: number, scope: BudgetScope): string {
  const percent = Math.round(warnAt * 100)
  return `${scopeLabel(scope)} cost at ${formatUsd(spent)} of the ${formatUsd(limit)} budget (${percent}% warn threshold).`
}

// Warn/exceeded notices fire once per session and level. Session IDs are unique,
// so a process-lifetime latch is enough; clearNotices exists for tests.
const noticed = new Map<string, Set<BudgetLevel>>()

export function firstNotice(sessionID: string, level: BudgetLevel): boolean {
  let levels = noticed.get(sessionID)
  if (!levels) {
    levels = new Set()
    noticed.set(sessionID, levels)
  }
  if (levels.has(level)) return false
  levels.add(level)
  return true
}

export function clearNotices(sessionID?: string): void {
  if (sessionID === undefined) {
    noticed.clear()
    return
  }
  noticed.delete(sessionID)
}
