export * as Credential from "./credential"

import { asc, eq } from "drizzle-orm"
import { Context, Effect, Layer, Option, Schema } from "effect"
import { Credential } from "@coderrupee/schema/credential"
import { Integration } from "@coderrupee/schema/integration"
import { Database } from "./database/database"
import { EventV2 } from "./event"
import { makeGlobalNode } from "./effect/app-node"
import { CredentialTable } from "./credential/sql"

export const ID = Credential.ID
export type ID = Credential.ID

export const OAuth = Credential.OAuth
export type OAuth = Credential.OAuth

export const Key = Credential.Key
export type Key = Credential.Key

export const Value = Credential.Value
export type Value = Credential.Value

export class Info extends Schema.Class<Info>("Credential.Info")({
  id: ID,
  integrationID: Integration.ID,
  label: Schema.String,
  active: Schema.Boolean,
  value: Value,
}) {}

export interface LegacyEntry {
  readonly integrationID: Integration.ID
  readonly label?: string
  readonly value: Value
}

/**
 * Optional bridge supplied by the legacy v1 auth store. Core never imports v1 auth:
 * when the bridge is in context, credential reads lazily copy legacy entries once and
 * removing the last credential for an integration also clears its legacy entry.
 */
export interface LegacyInterface {
  /** Reads legacy entries. Must not call Credential service methods. */
  readonly read: () => Effect.Effect<readonly LegacyEntry[]>
  /** Removes any legacy entry for an integration. Must not call Credential service methods. */
  readonly remove: (integrationID: Integration.ID) => Effect.Effect<void>
}

export class Legacy extends Context.Service<Legacy, LegacyInterface>()("@coderrupee/v2/CredentialLegacy") {}

export interface Interface {
  /** Returns every stored credential. */
  readonly all: () => Effect.Effect<Info[]>
  /** Returns stored credentials belonging to one integration. */
  readonly list: (integrationID: Integration.ID) => Effect.Effect<Info[]>
  /** Returns one stored credential by ID. */
  readonly get: (id: ID) => Effect.Effect<Info | undefined>
  /** Stores a new credential, preserving existing credentials for the integration. */
  readonly create: (input: {
    readonly id?: ID
    readonly integrationID: Integration.ID
    readonly value: Value
    readonly label?: string
    readonly activate?: boolean
  }) => Effect.Effect<Info>
  /** Makes one stored credential the active credential for its integration. */
  readonly activate: (id: ID) => Effect.Effect<Info | undefined>
  /** Updates the label or secret value of a stored credential. */
  readonly update: (id: ID, updates: Partial<Pick<Info, "label" | "value">>) => Effect.Effect<void>
  /** Removes a stored credential. */
  readonly remove: (id: ID) => Effect.Effect<void>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/v2/Credential") {}

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const { db } = yield* Database.Service
    const events = yield* EventV2.Service
    const publishUpdated = (credential: Info) =>
      events
        .publish(Credential.Event.Updated, {
          integrationID: credential.integrationID,
          credentialID: credential.id,
        })
        .pipe(Effect.ignore)
    const publishSwitched = (integrationID: Info["integrationID"], credentialID: ID | null) =>
      events.publish(Credential.Event.Switched, { integrationID, credentialID }).pipe(Effect.ignore)
    const decode = Schema.decodeUnknownSync(Value)
    const stored = (row: typeof CredentialTable.$inferSelect) => {
      if (!row.integration_id) return
      return new Info({
        id: row.id,
        integrationID: row.integration_id,
        label: row.label,
        active: row.active ?? true,
        value: decode(row.value),
      })
    }
    // Active first, then oldest first, with the row id as a stable final tie-breaker.
    const ordered = (rows: (typeof CredentialTable.$inferSelect)[]) =>
      rows
        .flatMap((row) => {
          const credential = stored(row)
          return credential ? [{ credential, created: row.time_created ?? 0 }] : []
        })
        .sort(
          (a, b) =>
            Number(b.credential.active) - Number(a.credential.active) ||
            a.created - b.created ||
            a.credential.id.localeCompare(b.credential.id),
        )
        .map((item) => item.credential)

    const insertActive = (input: {
      readonly id?: ID
      readonly integrationID: Integration.ID
      readonly label?: string
      readonly value: Value
      readonly active: boolean
    }) =>
      Effect.gen(function* () {
        const credential = new Info({
          id: input.id ?? ID.create(),
          integrationID: input.integrationID,
          label: input.label ?? "default",
          active: input.active,
          value: input.value,
        })
        yield* db
          .transaction((tx) =>
            Effect.gen(function* () {
              if (credential.active) {
                yield* tx
                  .update(CredentialTable)
                  .set({ active: false })
                  .where(eq(CredentialTable.integration_id, credential.integrationID))
                  .run()
              }
              yield* tx
                .insert(CredentialTable)
                .values({
                  id: credential.id,
                  integration_id: credential.integrationID,
                  label: credential.label,
                  active: credential.active,
                  value: credential.value,
                })
                .run()
            }),
          )
          .pipe(Effect.orDie)
        yield* publishUpdated(credential)
        if (credential.active) yield* publishSwitched(credential.integrationID, credential.id)
        return credential
      })

    const runMigration = (bridge: LegacyInterface) =>
      Effect.gen(function* () {
        const entries = yield* bridge.read()
        for (const entry of entries) {
          const existing = yield* db
            .select({ id: CredentialTable.id })
            .from(CredentialTable)
            .where(eq(CredentialTable.integration_id, entry.integrationID))
            .all()
            .pipe(Effect.orDie)
          if (existing.length > 0) continue
          yield* insertActive({
            integrationID: entry.integrationID,
            label: entry.label,
            value: entry.value,
            active: true,
          })
        }
      }).pipe(
        Effect.catch((cause) =>
          Effect.logWarning("failed to migrate legacy auth credentials to core credential store", { cause }),
        ),
      )

    let migration: Effect.Effect<void> | undefined
    const ensureMigrated = Effect.gen(function* () {
      const bridge = yield* Effect.serviceOption(Legacy)
      if (Option.isNone(bridge)) return
      if (!migration) migration = yield* Effect.cached(runMigration(bridge.value))
      yield* migration
    })

    return Service.of({
      all: Effect.fn("Credential.all")(function* () {
        yield* ensureMigrated
        const rows = yield* db.select().from(CredentialTable).all().pipe(Effect.orDie)
        return ordered(rows)
      }),
      list: Effect.fn("Credential.list")(function* (integrationID) {
        yield* ensureMigrated
        const rows = yield* db
          .select()
          .from(CredentialTable)
          .where(eq(CredentialTable.integration_id, integrationID))
          .all()
          .pipe(Effect.orDie)
        return ordered(rows)
      }),
      get: Effect.fn("Credential.get")(function* (id) {
        yield* ensureMigrated
        const row = yield* db.select().from(CredentialTable).where(eq(CredentialTable.id, id)).get().pipe(Effect.orDie)
        return row ? stored(row) : undefined
      }),
      create: Effect.fn("Credential.create")(function* (input) {
        const existing = yield* db
          .select({ id: CredentialTable.id })
          .from(CredentialTable)
          .where(eq(CredentialTable.integration_id, input.integrationID))
          .all()
          .pipe(Effect.orDie)
        // Preserve existing accounts. A new credential becomes active unless activate is
        // explicitly false (then it is only active when it is the integration's first).
        const active = input.activate === false ? existing.length === 0 : true
        return yield* insertActive({
          id: input.id,
          integrationID: input.integrationID,
          label: input.label,
          value: input.value,
          active,
        })
      }),
      activate: Effect.fn("Credential.activate")(function* (id) {
        const row = yield* db.select().from(CredentialTable).where(eq(CredentialTable.id, id)).get().pipe(Effect.orDie)
        if (!row?.integration_id) return undefined
        yield* db
          .transaction((tx) =>
            Effect.gen(function* () {
              yield* tx
                .update(CredentialTable)
                .set({ active: false })
                .where(eq(CredentialTable.integration_id, row.integration_id!))
                .run()
              yield* tx.update(CredentialTable).set({ active: true }).where(eq(CredentialTable.id, id)).run()
            }),
          )
          .pipe(Effect.orDie)
        const next = stored({ ...row, active: true } as typeof CredentialTable.$inferSelect)
        yield* publishUpdated(next!)
        yield* publishSwitched(row.integration_id, id)
        return next
      }),
      update: Effect.fn("Credential.update")(function* (id, updates) {
        if (!updates.label && !updates.value) return
        const existing = yield* db.select().from(CredentialTable).where(eq(CredentialTable.id, id)).get().pipe(Effect.orDie)
        yield* db
          .update(CredentialTable)
          .set({ label: updates.label, value: updates.value })
          .where(eq(CredentialTable.id, id))
          .run()
          .pipe(Effect.orDie)
        if (existing?.integration_id) {
          yield* publishUpdated(
            new Info({
              id: existing.id,
              integrationID: existing.integration_id,
              label: updates.label ?? existing.label,
              active: existing.active ?? true,
              value: updates.value ?? decode(existing.value),
            }),
          )
        }
      }),
      remove: Effect.fn("Credential.remove")(function* (id) {
        const existing = yield* db.select().from(CredentialTable).where(eq(CredentialTable.id, id)).get().pipe(Effect.orDie)
        const integrationID = existing?.integration_id
        const remaining = yield* db
          .transaction((tx) =>
            Effect.gen(function* () {
              yield* tx.delete(CredentialTable).where(eq(CredentialTable.id, id)).run()
              if (!integrationID) return [] as (typeof CredentialTable.$inferSelect)[]
              const rows = yield* tx
                .select()
                .from(CredentialTable)
                .where(eq(CredentialTable.integration_id, integrationID))
                .all()
              if ((existing?.active ?? true) && rows.length > 0) {
                const sorted = rows.toSorted(
                  (a, b) => (a.time_created ?? 0) - (b.time_created ?? 0) || a.id.localeCompare(b.id),
                )
                const next = sorted[0]!
                yield* tx
                  .update(CredentialTable)
                  .set({ active: false })
                  .where(eq(CredentialTable.integration_id, integrationID))
                  .run()
                yield* tx.update(CredentialTable).set({ active: true }).where(eq(CredentialTable.id, next.id)).run()
              }
              return rows
            }),
          )
          .pipe(Effect.orDie)
        if (!existing?.integration_id) return
        yield* events
          .publish(Credential.Event.Updated, {
            integrationID: existing.integration_id,
            credentialID: existing.id,
          })
          .pipe(Effect.ignore)
        const orderedRemaining = ordered(remaining)
        const next = orderedRemaining[0]
        yield* publishSwitched(existing.integration_id, next?.id ?? null)
        if (remaining.length === 0) {
          const bridge = yield* Effect.serviceOption(Legacy)
          if (Option.isSome(bridge)) {
            yield* bridge.value.remove(existing.integration_id).pipe(
              Effect.catch((cause) =>
                Effect.logWarning("failed to remove legacy auth entry", {
                  integrationID: existing.integration_id,
                  cause,
                }),
              ),
            )
          }
        }
      }),
    })
  }),
)

export const node = makeGlobalNode({ service: Service, layer, deps: [Database.node, EventV2.node] })
