export * as Credential from "./credential"

import { asc, eq } from "drizzle-orm"
import { Context, Effect, Layer, Schema } from "effect"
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

export interface Interface {
  /** Returns every stored credential. */
  readonly all: () => Effect.Effect<Info[]>
  /** Returns stored credentials belonging to one integration. */
  readonly list: (integrationID: Integration.ID) => Effect.Effect<Info[]>
  /** Returns one stored credential by ID. */
  readonly get: (id: ID) => Effect.Effect<Info | undefined>
  /** Replaces any credential for an integration and returns the new record. */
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

    return Service.of({
      all: Effect.fn("Credential.all")(function* () {
        const rows = yield* db
          .select()
          .from(CredentialTable)
          .orderBy(asc(CredentialTable.time_created))
          .all()
          .pipe(Effect.orDie)
        return rows
          .flatMap((row) => {
            const credential = stored(row)
            return credential ? [credential] : []
          })
          .sort((a, b) => Number(b.active) - Number(a.active))
      }),
      list: Effect.fn("Credential.list")(function* (integrationID) {
        const rows = yield* db
          .select()
          .from(CredentialTable)
          .where(eq(CredentialTable.integration_id, integrationID))
          .orderBy(asc(CredentialTable.time_created))
          .all()
          .pipe(Effect.orDie)
        return rows
          .flatMap((row) => {
            const credential = stored(row)
            return credential ? [credential] : []
          })
          .sort((a, b) => Number(b.active) - Number(a.active))
      }),
      get: Effect.fn("Credential.get")(function* (id) {
        const row = yield* db.select().from(CredentialTable).where(eq(CredentialTable.id, id)).get().pipe(Effect.orDie)
        return row ? stored(row) : undefined
      }),
      create: Effect.fn("Credential.create")(function* (input) {
        const existing = yield* db
          .select()
          .from(CredentialTable)
          .where(eq(CredentialTable.integration_id, input.integrationID))
          .all()
          .pipe(Effect.orDie)
        const keepExisting = input.activate === false && existing.length > 0
        const credential = new Info({
          id: input.id ?? ID.create(),
          integrationID: input.integrationID,
          label: input.label ?? "default",
          active: !keepExisting,
          value: input.value,
        })
        yield* db
          .transaction((tx) =>
            Effect.gen(function* () {
              if (!keepExisting) {
                yield* tx
                  .delete(CredentialTable)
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
        yield* publishSwitched(credential.integrationID, keepExisting ? null : credential.id)
        return credential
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
        yield* db.delete(CredentialTable).where(eq(CredentialTable.id, id)).run().pipe(Effect.orDie)
        if (existing?.integration_id) {
          yield* events
            .publish(Credential.Event.Updated, {
              integrationID: existing.integration_id,
              credentialID: existing.id,
            })
            .pipe(Effect.ignore)
          const remaining = yield* db
            .select()
            .from(CredentialTable)
            .where(eq(CredentialTable.integration_id, existing.integration_id))
            .orderBy(asc(CredentialTable.time_created))
            .all()
            .pipe(Effect.orDie)
          const wasActive = existing.active ?? true
          const next = wasActive ? remaining[0] : remaining.find((item) => item.active)
          if (wasActive && next) {
            yield* db
              .update(CredentialTable)
              .set({ active: true })
              .where(eq(CredentialTable.id, next.id))
              .run()
              .pipe(Effect.orDie)
            yield* publishSwitched(existing.integration_id, next.id)
          } else {
            yield* publishSwitched(existing.integration_id, next?.id ?? null)
          }
        }
      }),
    })
  }),
)

export const node = makeGlobalNode({ service: Service, layer, deps: [Database.node, EventV2.node] })
