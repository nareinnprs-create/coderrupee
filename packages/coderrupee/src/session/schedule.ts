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

const ID = ScheduleSchema.ID
type When = ScheduleSchema.When

export class NotFoundError extends Schema.TaggedErrorClass<NotFoundError>()("Schedule.NotFoundError", {
  scheduleID: ID,
}) {
  override get message() {
    return `Schedule not found: ${this.scheduleID}`
  }
}

export class InvalidError extends Schema.TaggedErrorClass<InvalidError>()("Schedule.InvalidError", {
  reason: Schema.String,
}) {
  override get message() {
    return this.reason
  }
}

export class DisabledError extends Schema.TaggedErrorClass<DisabledError>()("Schedule.DisabledError", {}) {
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

    const settings = Effect.gen(function* () {
      const cfg = yield* config.get()
      return { enabled: cfg.experimental?.schedules === true, timezone: cfg.timezone }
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
      const { SessionPrompt } = yield* Effect.promise(() => import("./prompt"))
      const promptSvc = yield* Effect.serviceOption(SessionPrompt.Service)
      if (Option.isNone(promptSvc)) {
        yield* update(row, { last_outcome: "failed", retry_at: now + FAILED_RETRY, time_updated: now })
        return
      }
      yield* promptSvc.value
        .prompt({
          sessionID: session.id,
          parts: [{ type: "text", text: row.action.prompt }],
        })
        .pipe(Effect.orDie)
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
        const when = input.when
        if (when === undefined) return yield* new InvalidError({ reason: "when is required" })
        if (input.ends?.times !== undefined && input.ends.times < 1)
          return yield* new InvalidError({ reason: "ends.times must be at least 1" })
        const zone = yield* resolveZone(when.tz)
        const now = yield* Clock.currentTimeMillis
        const due = yield* firstDue(when, zone, now)
        const ends = yield* endsAt(input.ends, zone, now)
        if (ends !== null && due > ends)
          return yield* new InvalidError({ reason: "The schedule ends before it first fires" })
        const scheduleID = ID.create()
        const remaining = input.ends?.times ?? null
        const row = yield* db
          .insert(ScheduleTable)
          .values({
            id: scheduleID,
            session_id: input.sessionID,
            name: input.name ?? null,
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
  deps: [Database.node, Session.node, Config.node],
})
