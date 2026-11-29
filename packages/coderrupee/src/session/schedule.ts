export * as Schedule from "./schedule"

import { Cause, Clock, Context, Cron, DateTime, Duration, Effect, Layer, Latch, Option, Result, Schema } from "effect"
import { and, asc, eq, gt, isNull, lte, min, or } from "drizzle-orm"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { Database } from "@coderrupee/core/database/database"
import { Schedule as ScheduleSchema } from "@coderrupee/schema/schedule"
import { ScheduleTable } from "@coderrupee/core/session/schedule.sql"
import { SessionID } from "./schema"
import { Session } from "./session"
import { Config } from "@/config/config"
import { ScheduleCheck } from "./schedule/check"
import { AppProcess } from "@coderrupee/core/process"
import { Shell } from "@coderrupee/core/shell"
import type { SessionPrompt } from "./prompt"

const ID = ScheduleSchema.ID
type When = ScheduleSchema.When

export class NotFoundError extends Schema.TaggedError<NotFoundError>()("Schedule.NotFoundError", {
  scheduleID: ID,
}) {
  override get message() {
    return `Schedule not found: ${this.scheduleID}`
  }
}

export class InvalidError extends Schema.TaggedError<InvalidError>()("Schedule.InvalidError", {
  reason: Schema.String,
}) {
  override get message() {
    return this.reason
  }
}

export class DisabledError extends Schema.TaggedError<DisabledError>()("Schedule.DisabledError", {}) {
  override get message() {
    return "Scheduled tasks are disabled; set experimental.schedules in config"
  }
}

export interface Interface {
  readonly create: (input: ScheduleSchema.CreateInput) => Effect.Effect<ScheduleSchema.Info, InvalidError | DisabledError>
  readonly list: (input?: { readonly sessionID?: SessionID }) => Effect.Effect<ScheduleSchema.Info[]>
  readonly get: (id: ScheduleSchema.ID) => Effect.Effect<ScheduleSchema.Info, NotFoundError>
  readonly pause: (id: ScheduleSchema.ID) => Effect.Effect<ScheduleSchema.Info, NotFoundError>
  readonly resume: (id: ScheduleSchema.ID) => Effect.Effect<ScheduleSchema.Info, NotFoundError>
  readonly remove: (id: ScheduleSchema.ID) => Effect.Effect<void, NotFoundError>
  /** Whether experimental.schedules is on. */
  readonly enabled: () => Effect.Effect<boolean>
  /** Fires every schedule that is due now, at most once each. */
  readonly tick: Effect.Effect<void>
  /** Runs `tick` whenever a schedule falls due, until interrupted. All state lives in the table, so exactly one process may run this: the server. */
  readonly run: Effect.Effect<never>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/Schedule") {}

type Row = typeof ScheduleTable.$inferSelect

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const MIN_INTERVAL = MINUTE
const DEFAULT_UNTIL_EVERY: When = { type: "every", every: "30 seconds" }
const DEFAULT_UNTIL_AFTER = 24 * HOUR
/** A firing this far past its due time is marked late. */
const LATE_AFTER = 60_000
/** The loop re-reads the table at least this often, so clock jumps are caught. */
const MAX_SLEEP = 30_000
/** How long a due schedule waits before re-checking the flag, while schedules are off. */
const DISABLED_RETRY = HOUR
/** How long a schedule whose prompt failed waits before trying again. */
const FAILED_RETRY = 5 * MINUTE
const CHECK_FAILED_RETRY = MINUTE
const MAX_CHECK_FAILURES = 3
const TICK_CONCURRENCY = 4

const decodeDuration = Schema.decodeUnknownOption(Schema.DurationFromString)

/** Milliseconds in a duration string, or undefined when it is not one. */
export const durationMillis = (value: string) => {
  const decoded = Option.getOrUndefined(decodeDuration(value))
  return decoded === undefined ? undefined : Duration.toMillis(decoded)
}

const duration = (value: string) =>
  Effect.gen(function* () {
    const parsed = durationMillis(value)
    if (parsed === undefined) return yield* new InvalidError({ reason: `Invalid duration: ${value}` })
    if (parsed <= 0) return yield* new InvalidError({ reason: `Duration must be positive: ${value}` })
    return parsed
  })

/** Stored durations were validated on create. */
const millis = (value: string) => {
  const parsed = durationMillis(value)
  if (parsed === undefined) throw new Error(`Invalid duration: ${value}`)
  return parsed
}

const OFFSET = /\d(?:z|[+-]\d{2}:?\d{2})$/i

/** Parses an instant with an offset, or a wall-clock time in `zone`. */
const parseAt = (input: string, zone: DateTime.TimeZone) =>
  Option.map(
    OFFSET.test(input) ? DateTime.make(input) : DateTime.makeZoned(input, { timeZone: zone, adjustForTimeZone: true }),
    DateTime.toEpochMillis,
  )

/**
 * The first slot strictly after `now`, or undefined if the expression never matches a date. When clocks fall back,
 * Cron.next maps a repeated wall-clock time to its first occurrence, which is already past during the repeated hour,
 * so no slot fires twice: step past each such slot until one lands after `now`.
 */
export const nextCron = (cron: Cron.Cron, now: number, from = now): number | undefined => {
  const next = Option.liftThrowable(Cron.next)(cron, new Date(from))
  if (Option.isNone(next)) return undefined
  const at = next.value.getTime()
  return at > now ? at : nextCron(cron, now, at + HOUR)
}

/** The first slot strictly after `now`, or undefined for one-shots. */
export const following = (row: Pick<Row, "when" | "tz" | "next_due_at">, now: number) => {
  switch (row.when.type) {
    case "in":
    case "at":
      return undefined
    case "every": {
      // Keep the phase: skip every missed slot rather than firing them in a burst.
      const every = millis(row.when.every)
      const due = row.next_due_at ?? now
      return due + (Math.floor((now - due) / every) + 1) * every
    }
    case "cron":
      return nextCron(Cron.parseUnsafe(row.when.cron, row.tz), now)
  }
}

export const finished = (row: Pick<Row, "ends_at">, next: number | undefined, remaining: number | null) =>
  next === undefined || (remaining !== null && remaining <= 0) || (row.ends_at !== null && next > row.ends_at)

const optionalTime = (value: number | null) => (value === null ? undefined : DateTime.makeUnsafe(value))

const toInfo = (row: Row): ScheduleSchema.Info => ({
  id: row.id,
  sessionID: row.session_id ?? undefined,
  name: row.name ?? undefined,
  when: row.when,
  tz: row.tz,
  if: row.check?.mode === "if" ? row.check.condition : undefined,
  until: row.check?.mode === "until" ? row.check.condition : undefined,
  action: row.action,
  status: row.status,
  nextDueAt: optionalTime(row.next_due_at),
  endsAt: optionalTime(row.ends_at),
  remainingRuns: row.remaining_runs ?? undefined,
  runCount: row.run_count,
  lastFiredAt: optionalTime(row.last_fired_at),
  lastOutcome: row.last_outcome ?? undefined,
  time: { created: DateTime.makeUnsafe(row.time_created), updated: DateTime.makeUnsafe(row.time_updated) },
})

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const { db } = yield* Database.Service
    const sessions = yield* Session.Service
    const config = yield* Config.Service
    const doorbell = yield* Latch.make()
    const appProcess = yield* AppProcess.Service
    // `config` is instance-scoped: it must be read per run, never while the layer is constructed.
    const shell = Effect.map(config.get(), (cfg) => Shell.acceptable(cfg.shell))

    const admitWake = (prompt: SessionPrompt.Interface, sessionID: SessionID, text: string) =>
      prompt.prompt({ sessionID, parts: [{ type: "text", text }] }).pipe(Effect.orDie)

    const settings = Effect.gen(function* () {
      const cfg = yield* config.get()
      return { enabled: cfg.experimental?.schedules === true, timezone: cfg.timezone }
    })

    const resolveStoredCheck = (
      input: ScheduleSchema.CreateInput,
    ): Effect.Effect<ScheduleSchema.StoredCheck | undefined, InvalidError> =>
      Effect.gen(function* () {
        if (input.if !== undefined && input.until !== undefined)
          return yield* new InvalidError({ reason: "Choose either if or until, not both" })
        const resolvedCheck =
          input.if !== undefined
            ? ({ mode: "if" as const, condition: input.if } as ScheduleSchema.StoredCheck)
            : input.until !== undefined
              ? ({ mode: "until" as const, condition: input.until } as ScheduleSchema.StoredCheck)
              : undefined
        if (resolvedCheck === undefined) return undefined
        const validated = ScheduleCheck.validate(resolvedCheck.condition)
        if (Result.isFailure(validated)) return yield* new InvalidError({ reason: validated.failure })
        return resolvedCheck
      })

    const find = (id: ScheduleSchema.ID) =>
      db
        .select()
        .from(ScheduleTable)
        .where(eq(ScheduleTable.id, id))
        .get()
        .pipe(
          Effect.orDie,
          Effect.flatMap((row) => (row ? Effect.succeed(row) : Effect.fail(new NotFoundError({ scheduleID: id })))),
        )

    const update = (row: Row, values: Partial<Row>) =>
      db
        .update(ScheduleTable)
        .set(values)
        .where(and(eq(ScheduleTable.id, row.id), eq(ScheduleTable.status, "active")))
        .run()
        .pipe(Effect.orDie)

    const fire = Effect.fnUntraced(function* (row: Row, session: Session.Info, due: number, now: number) {
      const late = now - due >= LATE_AFTER
      const next = following(row, now)
      const run = row.run_count + 1
      // SessionPrompt is resolved lazily from the fiber context: it depends on the tool registry, which depends
      // back on Schedule, so Schedule cannot require it at layer level nor import it statically (module cycle).
      // The app runtime always has the service in scope.
      // SessionPrompt is resolved lazily from the fiber context: it depends on the tool registry, which depends
      // back on Schedule, so Schedule cannot require it at layer level nor import it statically (module cycle).
      // The app runtime always has the service in scope.
      const { SessionPrompt } = yield* Effect.promise(() => import("./prompt"))
      const promptSvc = yield* Effect.serviceOption(SessionPrompt.Service)
      if (Option.isNone(promptSvc)) {
        yield* update(row, { last_outcome: "failed", retry_at: now + FAILED_RETRY, time_updated: now })
        return
      }
      if (row.check !== null) {
        const check = row.check
        const shellImpl = yield* shell
        const outcome = yield* ScheduleCheck.evaluate(appProcess, session.directory, shellImpl, check, row.state ?? null)
        if (!outcome.ok) {
          const strikes = row.failures + 1
          if (!outcome.invalid && strikes < MAX_CHECK_FAILURES) {
            yield* update(row, { failures: strikes, last_outcome: "failed", retry_at: now + CHECK_FAILED_RETRY, time_updated: now })
            return
          }
          const note = outcome.invalid
            ? `[Schedule paused after invalid check: ${outcome.error}]`
            : `[Schedule paused after ${strikes} failed checks: ${outcome.error}]`
          yield* admitWake(promptSvc.value, session.id, `${row.action.prompt}\n\\n\\n${note}`)
          yield* db.update(ScheduleTable).set({ status: "paused", failures: strikes, run_count: run, last_fired_at: now, last_outcome: "failed", retry_at: null, time_updated: now }).where(eq(ScheduleTable.id, row.id)).run().pipe(Effect.orDie)
          return
        }
        if (!outcome.wake) {
          const checks = row.checks + 1
          const ended = next === undefined || (row.ends_at !== null && next > row.ends_at)
          if (check.mode === "until" && ended) {
            yield* admitWake(promptSvc.value, session.id, `${row.action.prompt}\n\\n\\n[Schedule timed out without matching: ${ScheduleCheck.describe(check.condition)}]`)
            yield* db.update(ScheduleTable).set({ status: "done", checks, failures: 0, state: outcome.state, run_count: run, last_message_id: null, last_fired_at: now, last_outcome: "expired", next_due_at: null, remaining_runs: 0, retry_at: null, time_updated: now }).where(eq(ScheduleTable.id, row.id)).run().pipe(Effect.orDie)
            return
          }
          yield* update(row, { checks, failures: 0, state: outcome.state, last_outcome: "checked", retry_at: null, ...(ended ? { status: "done" as const, next_due_at: null } : { next_due_at: next }), time_updated: now })
          return
        }
        const text = outcome.message === undefined ? row.action.prompt : `${row.action.prompt}\n\\n\\n${outcome.message}`
        yield* admitWake(promptSvc.value, session.id, text)
        const remaining = check.mode === "until" ? 0 : row.remaining_runs === null ? null : row.remaining_runs - 1
        const done = check.mode === "until" || finished(row, next, remaining)
        yield* db.update(ScheduleTable).set({ run_count: run, checks: row.checks + 1, failures: 0, state: outcome.state, last_fired_at: now, last_outcome: late ? "late" : "fired", retry_at: null, remaining_runs: remaining, ...(done ? { status: "done" as const } : {}), next_due_at: done ? null : next, time_updated: now }).where(eq(ScheduleTable.id, row.id)).run().pipe(Effect.orDie)
        return
      }

      yield* admitWake(promptSvc.value, session.id, row.action.prompt)
      const remaining = row.remaining_runs === null ? null : row.remaining_runs - 1
      const done = finished(row, next, remaining)
      yield* db
        .update(ScheduleTable)
        .set({
          run_count: run,
          last_fired_at: now,
          last_outcome: late ? "late" : "fired",
          retry_at: null,
          remaining_runs: remaining,
          ...(done ? { status: "done" as const } : {}),
          next_due_at: done ? null : next,
          time_updated: now,
        })
        .where(eq(ScheduleTable.id, row.id))
        .run()
        .pipe(Effect.orDie)
    })

    const step = Effect.fnUntraced(function* (row: Row, now: number) {
      const due = row.next_due_at
      if (due === null || row.session_id === null) return
      const session = yield* sessions.get(row.session_id)
      if (!(yield* settings).enabled) {
        // Reading the flag is cheap, but retrying every tick is not; the row keeps its due time, so once the
        // flag is back on it catches up like any missed slot.
        yield* update(row, { last_outcome: "disabled", retry_at: now + DISABLED_RETRY, time_updated: now })
        return
      }
      yield* fire(row, session, due, now)
    })

    const tickAt = Effect.fnUntraced(function* (now: number) {
      const due = yield* db
        .select()
        .from(ScheduleTable)
        .where(
          and(
            eq(ScheduleTable.status, "active"),
            lte(ScheduleTable.next_due_at, now),
            or(isNull(ScheduleTable.retry_at), lte(ScheduleTable.retry_at, now)),
          ),
        )
        .orderBy(asc(ScheduleTable.next_due_at))
        .all()
        .pipe(Effect.orDie)
      yield* Effect.forEach(
        due,
        (row) =>
          step(row, now).pipe(
            Effect.catchCause((cause) => {
              if (Cause.hasInterruptsOnly(cause)) return Effect.interrupt
              return Effect.logWarning("schedule failed to fire", { scheduleID: row.id, cause }).pipe(
                Effect.andThen(update(row, { last_outcome: "failed", retry_at: now + FAILED_RETRY, time_updated: now })),
              )
            }),
          ),
        { discard: true, concurrency: due.length > 1 ? TICK_CONCURRENCY : 1 },
      )
    }, Effect.withSpan("Schedule.tick"))

    const tick = Effect.flatMap(Clock.currentTimeMillis, tickAt)

    const nextWake = Effect.fnUntraced(function* (from: number) {
      const row = yield* db
        .select({ at: min(ScheduleTable.next_due_at) })
        .from(ScheduleTable)
        .where(and(eq(ScheduleTable.status, "active"), gt(ScheduleTable.next_due_at, from)))
        .get()
        .pipe(Effect.orDie)
      if (row?.at == null) return MAX_SLEEP
      return Math.max(0, Math.min(MAX_SLEEP, row.at - (yield* Clock.currentTimeMillis)))
    })

    const loop = Effect.gen(function* () {
      yield* doorbell.close
      const now = yield* Clock.currentTimeMillis
      yield* tickAt(now).pipe(Effect.catchCause((cause) => Effect.logError("schedule tick failed", { cause })))
      const wait = yield* nextWake(now)
      if (wait > 0) yield* doorbell.await.pipe(Effect.timeoutOption(Duration.millis(wait)))
    })

    const run = Effect.forever(loop)

    const resolveZone = (tz: string | undefined) => {
      if (tz === undefined) return Effect.succeed(DateTime.zoneMakeLocal())
      return Option.match(DateTime.zoneMakeNamed(tz), {
        onNone: () => Effect.fail(new InvalidError({ reason: `Unknown time zone: ${tz}` })),
        onSome: Effect.succeed,
      })
    }

    const firstDue = Effect.fnUntraced(function* (
      when: When,
      zone: DateTime.TimeZone,
      now: number,
    ) {
      switch (when.type) {
        case "in":
          return now + (yield* duration(when.in))
        case "at": {
          const at = parseAt(when.at, zone)
          if (Option.isNone(at)) return yield* new InvalidError({ reason: `Invalid time: ${when.at}` })
          if (at.value <= now) return yield* new InvalidError({ reason: `Time is in the past: ${when.at}` })
          return at.value
        }
        case "every": {
          const every = yield* duration(when.every)
          if (every < MIN_INTERVAL)
            return yield* new InvalidError({ reason: "every must be at least 1 minute" })
          return now + every
        }
        case "cron": {
          const cron = Cron.parse(when.cron, zone)
          if (Result.isFailure(cron)) return yield* new InvalidError({ reason: cron.failure.message })
          if (cron.success.seconds.size !== 1)
            return yield* new InvalidError({ reason: "cron must fire at most once a minute" })
          const next = nextCron(cron.success, now)
          if (next === undefined) return yield* new InvalidError({ reason: `cron never fires: ${when.cron}` })
          return next
        }
      }
    })

    const endsAt = Effect.fnUntraced(function* (
      ends: ScheduleSchema.Ends | undefined,
      zone: DateTime.TimeZone,
      now: number,
    ) {
      const after = ends?.after === undefined ? undefined : now + (yield* duration(ends.after))
      if (ends?.at === undefined) return after ?? null
      const at = parseAt(ends.at, zone)
      if (Option.isNone(at)) return yield* new InvalidError({ reason: `Invalid time: ${ends.at}` })
      return Math.min(at.value, after ?? at.value)
    })

    return Service.of({
      create: Effect.fn("Schedule.create")(function* (input) {
        if (input.if !== undefined || input.until !== undefined)
          return yield* new InvalidError({
            reason: "Schedule conditions (if/until) are not supported yet; omit them for now",
          })
        if (!(yield* settings).enabled) return yield* new DisabledError()
        const check = yield* resolveStoredCheck(input)
        const when = input.when ?? (check?.mode === "until" ? DEFAULT_UNTIL_EVERY : undefined)
        if (when === undefined) return yield* new InvalidError({ reason: "when is required unless until is set" })
        if (input.ends?.times !== undefined && input.ends.times < 1)
          return yield* new InvalidError({ reason: "ends.times must be at least 1" })
        const zone = yield* resolveZone(when.tz)
        const now = yield* Clock.currentTimeMillis
        const due = yield* firstDue(when, zone, now)
        const ends = yield* endsAt(input.ends, zone, now)
        if (ends !== null && due > ends)
          return yield* new InvalidError({ reason: "The schedule ends before it first fires" })
        const scheduleID = ID.create()
        // `until` matches immediately and `changes` baselines its state, so both run their first check at creation.
        const seeded =
          check === undefined
            ? { matched: false as const, state: null as Schema.Json, checks: 0 }
            : yield* Effect.gen(function* () {
                const shouldSeed =
                  check.mode === "until" ||
                  (check.condition.type === "shell" && check.condition.changes === true)
                if (!shouldSeed) return { matched: false as const, state: null as Schema.Json, checks: 0 }
                const session = yield* sessions.get(input.sessionID).pipe(Effect.orDie)
                const shellImpl = yield* shell
                const init = yield* ScheduleCheck.evaluate(appProcess, session.directory, shellImpl, check, null)
                if (!init.ok) {
                  if (init.invalid) return yield* new InvalidError({ reason: init.error })
                  return { matched: false as const, state: null as Schema.Json, checks: 0 }
                }
                if (check.mode === "until" && init.wake)
                  return { matched: true as const, state: init.state, message: init.message }
                return { matched: false as const, state: init.state, checks: 1 }
              })

        if (seeded.matched) {
          const row = yield* db
            .insert(ScheduleTable)
            .values({
              id: scheduleID,
              session_id: input.sessionID,
              name: input.name ?? null,
              check: check ?? null,
              state: seeded.state,
              checks: 1,
              action: input.action,
              when,
              tz: DateTime.zoneToString(zone),
              status: "done",
              next_due_at: null,
              ends_at: ends,
              remaining_runs: 0,
              run_count: 1,
              last_fired_at: now,
              last_outcome: "fired",
              time_created: now,
              time_updated: now,
            })
            .returning()
            .get()
            .pipe(Effect.orDie)
          return toInfo(row)
        }

        const remaining = check?.mode === "until" ? 1 : (input.ends?.times ?? null)
        const row = yield* db
          .insert(ScheduleTable)
          .values({
            id: scheduleID,
            session_id: input.sessionID,
            name: input.name ?? null,
            check: check ?? null,
            state: seeded.state,
            checks: seeded.checks,
            action: input.action,
            when,
            tz: DateTime.zoneToString(zone),
            next_due_at: due,
            ends_at: ends,
            remaining_runs: remaining,
            time_created: now,
            time_updated: now,
          })
          .returning()
          .get()
          .pipe(Effect.orDie)
        yield* doorbell.open
        return toInfo(row)
      }),
      list: Effect.fn("Schedule.list")(function* (input) {
        const rows = yield* db
          .select()
          .from(ScheduleTable)
          .where(input?.sessionID === undefined ? undefined : eq(ScheduleTable.session_id, input.sessionID))
          .orderBy(asc(ScheduleTable.time_created), asc(ScheduleTable.id))
          .all()
          .pipe(Effect.orDie)
        return rows.map((row) => toInfo(row))
      }),
      get: Effect.fn("Schedule.get")(function* (id) {
        return toInfo(yield* find(id))
      }),
      pause: Effect.fn("Schedule.pause")(function* (id) {
        const row = yield* find(id)
        if (row.status !== "active") return toInfo(row)
        const now = yield* Clock.currentTimeMillis
        yield* update(row, { status: "paused", time_updated: now })
        return toInfo(yield* find(id))
      }),
      resume: Effect.fn("Schedule.resume")(function* (id) {
        const row = yield* find(id)
        if (row.status !== "paused") return toInfo(row)
        const now = yield* Clock.currentTimeMillis
        // A one-shot that fell due while paused fires once, late; a repeating schedule resumes at its next slot.
        const next =
          row.next_due_at === null || row.next_due_at > now ? row.next_due_at : (following(row, now) ?? row.next_due_at)
        const done = next === null || finished(row, next, row.remaining_runs)
        yield* db
          .update(ScheduleTable)
          .set({
            status: done ? "done" : "active",
            next_due_at: done ? null : next,
            retry_at: null,
            time_updated: now,
          })
          .where(and(eq(ScheduleTable.id, id), eq(ScheduleTable.status, "paused")))
          .run()
          .pipe(Effect.orDie)
        yield* doorbell.open
        return toInfo(yield* find(id))
      }),
      remove: Effect.fn("Schedule.remove")(function* (id) {
        yield* find(id)
        yield* db.delete(ScheduleTable).where(eq(ScheduleTable.id, id)).run().pipe(Effect.orDie)
      }),
      enabled: Effect.fn("Schedule.enabled")(function* () {
        return (yield* settings).enabled
      }),
      tick,
      run,
    })
  }),
)

export const node: LayerNode.Node<Service> = LayerNode.make({
  service: Service,
  layer,
  deps: [Database.node, Session.node, Config.node, AppProcess.node],
})





