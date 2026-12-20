export * as SessionInput from "./input"

import { and, asc, eq, inArray, isNull, lte } from "drizzle-orm"
import { DateTime, Effect, Schema } from "effect"
import { Admitted, Delivery } from "@coderrupee/schema/session-input"
import { SessionInbox } from "@coderrupee/schema/session-inbox"
import type { Database } from "../database/database"
import type { EventV2 } from "../event"
import { SessionEvent } from "./event"
import { SessionMessage } from "./message"
import { Prompt } from "./prompt"
import { SessionSchema } from "./schema"
import { SessionInputTable, SessionMessageTable } from "./sql"

type DatabaseService = Database.Interface["db"]
type Row = typeof SessionInputTable.$inferSelect

export { Admitted, Delivery }

const decodeUserPayload = Schema.decodeUnknownSync(SessionInbox.UserPayload)
const encodeUserPayload = Schema.encodeSync(SessionInbox.UserPayload)
const decodeSyntheticPayload = Schema.decodeUnknownSync(SessionInbox.SyntheticPayload)
const decodeMovePayload = Schema.decodeUnknownSync(SessionInbox.MovePayload)

const userPayload = (prompt: Prompt, metadata?: Record<string, unknown>) =>
  SessionInbox.UserPayload.make({
    text: prompt.text,
    ...(prompt.files === undefined ? {} : { files: prompt.files }),
    ...(prompt.agents === undefined ? {} : { agents: prompt.agents }),
    ...(prompt.skills === undefined ? {} : { skills: prompt.skills }),
    ...(metadata === undefined ? {} : { metadata }),
  })

export class LifecycleConflict extends Schema.TaggedError<LifecycleConflict>()("SessionInput.LifecycleConflict", {
  id: SessionMessage.ID,
}) {}

const fromRowAdmitted = (row: Row): Admitted => {
  if (row.type !== "user") throw new LifecycleConflict({ id: SessionMessage.ID.make(row.id) })
  const payload = decodeUserPayload(row.data)
  return Admitted.make({
    admittedSeq: row.admitted_seq,
    id: SessionMessage.ID.make(row.id),
    sessionID: SessionSchema.ID.make(row.session_id),
    prompt: Prompt.make({
      text: payload.text,
      ...(payload.files === undefined ? {} : { files: payload.files }),
      ...(payload.agents === undefined ? {} : { agents: payload.agents }),
      ...(payload.skills === undefined ? {} : { skills: payload.skills }),
    }),
    ...(payload.metadata === undefined ? {} : { metadata: payload.metadata }),
    delivery: row.delivery ?? "steer",
    timeCreated: DateTime.makeUnsafe(row.time_created),
    ...(row.promoted_seq === null ? {} : { promotedSeq: row.promoted_seq }),
  })
}

const fromRow = (row: Row): SessionInbox.Info => {
  const base = {
    id: SessionMessage.ID.make(row.id),
    sessionID: SessionSchema.ID.make(row.session_id),
    time: { created: DateTime.makeUnsafe(row.time_created) },
  }
  const delivery = row.delivery ?? "steer"
  if (row.type === "user")
    return { ...base, type: "user", payload: decodeUserPayload(row.data), delivery }
  if (row.type === "synthetic")
    return { ...base, type: "synthetic", payload: decodeSyntheticPayload(row.data), delivery }
  if (row.type === "compaction") return { ...base, type: "compaction", payload: {}, delivery }
  if (row.type === "move") return { ...base, type: "move", payload: decodeMovePayload(row.data), delivery }
  throw new LifecycleConflict({ id: base.id })
}

const findRow = (db: DatabaseService, id: SessionMessage.ID) =>
  db.select().from(SessionInputTable).where(eq(SessionInputTable.id, id)).get().pipe(Effect.orDie)

export const find = Effect.fn("SessionInput.find")(function* (db: DatabaseService, id: SessionMessage.ID) {
  const row = yield* findRow(db, id)
  return row === undefined || row.type !== "user" ? undefined : fromRowAdmitted(row)
})

/** Admitted inbox items that have not been promoted into the transcript yet, oldest first. */
export const pending = Effect.fn("SessionInput.pending")(function* (
  db: DatabaseService,
  sessionID: SessionSchema.ID,
) {
  const rows = yield* db
    .select()
    .from(SessionInputTable)
    .where(and(eq(SessionInputTable.session_id, sessionID), isNull(SessionInputTable.promoted_seq)))
    .orderBy(asc(SessionInputTable.admitted_seq))
    .all()
    .pipe(Effect.orDie)
  return rows.map(fromRow)
})

export const admit = Effect.fn("SessionInput.admit")(function* (
  db: DatabaseService,
  events: EventV2.Interface,
  input: {
    readonly id: SessionMessage.ID
    readonly sessionID: SessionSchema.ID
    readonly prompt: Prompt
    readonly metadata?: Record<string, unknown>
    readonly delivery: Delivery
  },
) {
  const existing = yield* find(db, input.id)
  if (existing !== undefined) return existing
  const timestamp = yield* DateTime.now
  return yield* events
    .publish(SessionEvent.PromptAdmitted, {
      messageID: input.id,
      sessionID: input.sessionID,
      timestamp,
      prompt: input.prompt,
      metadata: input.metadata,
      delivery: input.delivery,
    })
    .pipe(
      Effect.flatMap((event) =>
        event.durable === undefined
          ? Effect.die("Prompt admission event is missing aggregate sequence")
          : Effect.succeed(
              Admitted.make({
                admittedSeq: event.durable.seq,
                id: input.id,
                sessionID: input.sessionID,
                prompt: input.prompt,
                ...(input.metadata === undefined ? {} : { metadata: input.metadata }),
                delivery: input.delivery,
                timeCreated: timestamp,
              }),
            ),
      ),
      Effect.catchDefect((defect) =>
        find(db, input.id).pipe(Effect.flatMap((stored) => (stored ? Effect.succeed(stored) : Effect.die(defect)))),
      ),
    )
})

export const projectAdmitted = Effect.fn("SessionInput.projectAdmitted")(function* (
  db: DatabaseService,
  input: {
    readonly admittedSeq: number
    readonly id: SessionMessage.ID
    readonly sessionID: SessionSchema.ID
    readonly prompt: Prompt
    readonly metadata?: Record<string, unknown>
    readonly delivery: Delivery
    readonly timeCreated: DateTime.Utc
  },
) {
  const message = yield* db
    .select({ id: SessionMessageTable.id })
    .from(SessionMessageTable)
    .where(eq(SessionMessageTable.id, input.id))
    .get()
    .pipe(Effect.orDie)
  if (message !== undefined) return yield* Effect.die(new LifecycleConflict({ id: input.id }))
  const stored = yield* db
    .insert(SessionInputTable)
    .values({
      id: input.id,
      session_id: input.sessionID,
      type: "user",
      data: encodeUserPayload(userPayload(input.prompt, input.metadata)),
      admitted_seq: input.admittedSeq,
      delivery: input.delivery,
      time_created: DateTime.toEpochMillis(input.timeCreated),
    })
    .onConflictDoNothing()
    .returning({ id: SessionInputTable.id })
    .get()
    .pipe(Effect.orDie)
  if (!stored) return yield* Effect.die(new LifecycleConflict({ id: input.id }))
})

export const projectPrompted = Effect.fn("SessionInput.projectPrompted")(function* (
  db: DatabaseService,
  input: {
    readonly id: SessionMessage.ID
    readonly sessionID: SessionSchema.ID
    readonly prompt: Prompt
    readonly metadata?: Record<string, unknown>
    readonly delivery: Delivery
    readonly timeCreated: DateTime.Utc
    readonly promotedSeq: number
  },
) {
  const updated = yield* db
    .update(SessionInputTable)
    .set({ promoted_seq: input.promotedSeq })
    .where(
      and(
        eq(SessionInputTable.id, input.id),
        eq(SessionInputTable.session_id, input.sessionID),
        isNull(SessionInputTable.promoted_seq),
      ),
    )
    .returning()
    .get()
    .pipe(Effect.orDie)
  if (updated) {
    if (updated.type !== "user") return yield* Effect.die(new LifecycleConflict({ id: input.id }))
    const stored = fromRowAdmitted(updated)
    if (!matchesProjection(stored, input)) return yield* Effect.die(new LifecycleConflict({ id: input.id }))
    return
  }

  const storedRow = yield* findRow(db, input.id)
  if (storedRow) {
    if (storedRow.type !== "user") return yield* Effect.die(new LifecycleConflict({ id: input.id }))
    const stored = fromRowAdmitted(storedRow)
    if (!matchesProjection(stored, input) || stored.promotedSeq !== input.promotedSeq)
      return yield* Effect.die(new LifecycleConflict({ id: input.id }))
    return
  }

  yield* db
    .insert(SessionInputTable)
    .values({
      id: input.id,
      session_id: input.sessionID,
      type: "user",
      data: encodeUserPayload(userPayload(input.prompt, input.metadata)),
      delivery: input.delivery,
      admitted_seq: input.promotedSeq,
      promoted_seq: input.promotedSeq,
      time_created: DateTime.toEpochMillis(input.timeCreated),
    })
    .run()
    .pipe(Effect.orDie)
})

export const hasPending = Effect.fn("SessionInput.hasPending")(function* (
  db: DatabaseService,
  sessionID: SessionSchema.ID,
  delivery: Delivery,
) {
  const row = yield* db
    .select({ id: SessionInputTable.id })
    .from(SessionInputTable)
    .where(
      and(
        eq(SessionInputTable.session_id, sessionID),
        inArray(SessionInputTable.type, ["user", "synthetic"]),
        isNull(SessionInputTable.promoted_seq),
        eq(SessionInputTable.delivery, delivery),
      ),
    )
    .limit(1)
    .get()
    .pipe(Effect.orDie)
  return row !== undefined
})

export const equivalent = (
  input: Admitted,
  expected: {
    readonly sessionID: SessionSchema.ID
    readonly prompt: Prompt
    readonly metadata?: Record<string, unknown>
    readonly delivery: Delivery
  },
) => input.delivery === expected.delivery && matchesPrompt(input, expected)

const matchesPrompt = (
  input: Admitted,
  expected: {
    readonly sessionID: SessionSchema.ID
    readonly prompt: Prompt
    readonly metadata?: Record<string, unknown>
  },
) =>
  input.sessionID === expected.sessionID &&
  JSON.stringify(encodeUserPayload(userPayload(input.prompt, input.metadata))) ===
    JSON.stringify(encodeUserPayload(userPayload(expected.prompt, expected.metadata)))

const matchesProjection = (
  input: Admitted,
  expected: {
    readonly sessionID: SessionSchema.ID
    readonly prompt: Prompt
    readonly metadata?: Record<string, unknown>
    readonly delivery: Delivery
    readonly timeCreated: DateTime.Utc
  },
) =>
  equivalent(input, expected) &&
  DateTime.toEpochMillis(input.timeCreated) === DateTime.toEpochMillis(expected.timeCreated)

const publish = Effect.fn("SessionInput.publish")(function* (
  db: DatabaseService,
  events: EventV2.Interface,
  sessionID: SessionSchema.ID,
  rows: ReadonlyArray<typeof SessionInputTable.$inferSelect>,
) {
  for (const row of rows) {
    const id = SessionMessage.ID.make(row.id)
    if (row.type === "synthetic") {
      const payload = decodeSyntheticPayload(row.data)
      yield* events
        .publish(SessionEvent.Synthetic, {
          sessionID,
          timestamp: DateTime.makeUnsafe(row.time_created),
          messageID: id,
          text: payload.text,
          description: payload.description,
          metadata: payload.metadata,
        })
        .pipe(Effect.asVoid)
      continue
    }
    if (row.type !== "user") continue
    const payload = decodeUserPayload(row.data)
    const prompt = Prompt.make({
      text: payload.text,
      ...(payload.files === undefined ? {} : { files: payload.files }),
      ...(payload.agents === undefined ? {} : { agents: payload.agents }),
      ...(payload.skills === undefined ? {} : { skills: payload.skills }),
    })
    yield* events
      .publish(SessionEvent.Prompted, {
        sessionID,
        timestamp: DateTime.makeUnsafe(row.time_created),
        messageID: id,
        prompt,
        metadata: payload.metadata,
        delivery: row.delivery ?? "steer",
      })
      .pipe(
        Effect.catchDefect((defect) =>
          defect instanceof LifecycleConflict
            ? find(db, id).pipe(
                Effect.flatMap((stored) => (stored?.promotedSeq === undefined ? Effect.die(defect) : Effect.void)),
              )
            : Effect.die(defect),
        ),
      )
  }
  return rows.length
})

export const admitSynthetic = Effect.fn("SessionInput.admitSynthetic")(function* (
  db: DatabaseService,
  events: EventV2.Interface,
  input: {
    readonly id: SessionMessage.ID
    readonly sessionID: SessionSchema.ID
    readonly text: string
    readonly description?: string
    readonly metadata?: Record<string, unknown>
    readonly delivery: Delivery
  },
) {
  const existing = yield* findRow(db, input.id)
  if (existing) {
    if (existing.session_id !== input.sessionID || existing.type !== "synthetic")
      return yield* Effect.die(new LifecycleConflict({ id: input.id }))
    return fromRow(existing) as SessionInbox.Synthetic
  }
  const timestamp = yield* DateTime.now
  const payload = SessionInbox.SyntheticPayload.make({
    text: input.text,
    ...(input.description === undefined ? {} : { description: input.description }),
    ...(input.metadata === undefined ? {} : { metadata: input.metadata }),
  })
  return yield* events
    .publish(SessionEvent.InboxEnqueued, {
      sessionID: input.sessionID,
      timestamp,
      inboxID: input.id,
      item: {
        type: "synthetic",
        payload,
        delivery: input.delivery,
      },
    })
    .pipe(
      Effect.map(
        (): SessionInbox.Synthetic => ({
          id: input.id,
          sessionID: input.sessionID,
          time: { created: timestamp },
          type: "synthetic",
          payload,
          delivery: input.delivery,
        }),
      ),
      Effect.catchDefect((defect) => {
        if (!(defect instanceof LifecycleConflict)) return Effect.die(defect)
        return findRow(db, input.id).pipe(
          Effect.flatMap((stored) =>
            stored ? Effect.succeed(fromRow(stored) as SessionInbox.Synthetic) : Effect.die(defect),
          ),
        )
      }),
    )
})

export const pendingRow = Effect.fn("SessionInput.pendingRow")(function* (
  db: DatabaseService,
  sessionID: SessionSchema.ID,
  id: SessionMessage.ID,
) {
  const row = yield* findRow(db, id)
  return row && row.session_id === sessionID && row.promoted_seq === null ? row : undefined
})

export const cancel = Effect.fn("SessionInput.cancel")(function* (
  _db: DatabaseService,
  events: EventV2.Interface,
  input: { readonly sessionID: SessionSchema.ID; readonly id: SessionMessage.ID },
) {
  yield* events.publish(SessionEvent.InboxCancelled, {
    sessionID: input.sessionID,
    timestamp: yield* DateTime.now,
    inboxID: input.id,
  })
})

export const setDelivery = Effect.fn("SessionInput.setDelivery")(function* (
  _db: DatabaseService,
  events: EventV2.Interface,
  input: { readonly sessionID: SessionSchema.ID; readonly id: SessionMessage.ID; readonly delivery: Delivery },
) {
  yield* events.publish(SessionEvent.InboxDeliveryChanged, {
    sessionID: input.sessionID,
    timestamp: yield* DateTime.now,
    inboxID: input.id,
    delivery: input.delivery,
  })
})

export const promoteSteers = Effect.fn("SessionInput.promoteSteers")(function* (
  db: DatabaseService,
  events: EventV2.Interface,
  sessionID: SessionSchema.ID,
  cutoff: number,
) {
  const rows = yield* db
    .select()
    .from(SessionInputTable)
    .where(
      and(
        eq(SessionInputTable.session_id, sessionID),
        inArray(SessionInputTable.type, ["user", "synthetic"]),
        isNull(SessionInputTable.promoted_seq),
        eq(SessionInputTable.delivery, "steer"),
        lte(SessionInputTable.admitted_seq, cutoff),
      ),
    )
    .orderBy(asc(SessionInputTable.admitted_seq))
    .all()
    .pipe(Effect.orDie)
  return yield* publish(db, events, sessionID, rows)
})

export const promoteNextQueued = Effect.fn("SessionInput.promoteNextQueued")(function* (
  db: DatabaseService,
  events: EventV2.Interface,
  sessionID: SessionSchema.ID,
) {
  const row = yield* db
    .select()
    .from(SessionInputTable)
    .where(
      and(
        eq(SessionInputTable.session_id, sessionID),
        inArray(SessionInputTable.type, ["user", "synthetic"]),
        isNull(SessionInputTable.promoted_seq),
        eq(SessionInputTable.delivery, "queue"),
      ),
    )
    .orderBy(asc(SessionInputTable.admitted_seq))
    .limit(1)
    .get()
    .pipe(Effect.orDie)
  return row === undefined ? false : yield* publish(db, events, sessionID, [row]).pipe(Effect.as(true))
})
