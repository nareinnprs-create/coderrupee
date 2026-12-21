export * as BlobService from "./blob"

import { createHash } from "node:crypto"
import { asc, eq } from "drizzle-orm"
import { Context, Effect, Layer, Schema } from "effect"
import { BlobStore } from "@coderrupee/schema/blob-store"
import { Database } from "./database/database"
import { makeGlobalNode } from "./effect/app-node"
import { MediaBlobTable } from "./session/sql"
import { BlobTable } from "./blob/sql"

export const ID = BlobStore.ID
export type ID = BlobStore.ID
export const Info = BlobStore.Info
export type Info = BlobStore.Info

export class NotFoundError extends Schema.TaggedError<NotFoundError>()("Blob.NotFoundError", {
  id: BlobStore.ID,
}) {}

export interface Interface {
  readonly list: () => Effect.Effect<Info[]>
  readonly get: (id: ID) => Effect.Effect<Info, NotFoundError>
  readonly content: (id: ID) => Effect.Effect<{ mime: string; data: Uint8Array }, NotFoundError>
  readonly create: (input: { mime: string; data: Uint8Array; name?: string }) => Effect.Effect<Info>
  readonly update: (id: ID, input: { mime?: string; name?: string }) => Effect.Effect<Info, NotFoundError>
  readonly remove: (id: ID) => Effect.Effect<boolean>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/v2/Blob") {}

const hashBytes = (raw: Uint8Array) => createHash("sha256").update(raw).digest("hex")

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const { db } = yield* Database.Service

    const toInfo = (row: typeof BlobTable.$inferSelect): Info => ({
      id: row.id,
      mime: row.mime,
      bytes: row.bytes,
    })

    const find = (id: ID) =>
      db
        .select()
        .from(BlobTable)
        .where(eq(BlobTable.id, id))
        .get()
        .pipe(Effect.orDie, Effect.flatMap((row) => (row ? Effect.succeed(row) : Effect.fail(new NotFoundError({ id })))))

    const list = Effect.fn("Blob.list")(function* () {
      const rows = yield* db.select().from(BlobTable).orderBy(asc(BlobTable.time_created), asc(BlobTable.id)).all().pipe(Effect.orDie)
      return rows.map(toInfo)
    })

    const get = Effect.fn("Blob.get")(function* (id: ID) {
      return toInfo(yield* find(id))
    })

    const content = Effect.fn("Blob.content")(function* (id: ID) {
      const row = yield* find(id)
      const media = yield* db
        .select({ mime: MediaBlobTable.mime, data: MediaBlobTable.data })
        .from(MediaBlobTable)
        .where(eq(MediaBlobTable.hash, row.hash))
        .get()
        .pipe(Effect.orDie)
      if (!media) return yield* new NotFoundError({ id })
      return {
        mime: media.mime,
        data: media.data instanceof Uint8Array ? media.data : new Uint8Array(media.data as ArrayBuffer),
      }
    })

    const create = Effect.fn("Blob.create")(function* (input: { mime: string; data: Uint8Array; name?: string }) {
      const hash = hashBytes(input.data)
      const bytes = input.data.byteLength
      const now = Date.now()
      const id = BlobStore.ID.create()
      yield* db
        .insert(MediaBlobTable)
        .values({ hash, mime: input.mime, bytes, data: Buffer.from(input.data) })
        .onConflictDoNothing()
        .run()
        .pipe(Effect.orDie)
      yield* db
        .insert(BlobTable)
        .values({
          id,
          hash,
          mime: input.mime,
          bytes,
          name: input.name ?? null,
          time_created: now,
          time_updated: now,
        })
        .run()
        .pipe(Effect.orDie)
      return toInfo(yield* find(id).pipe(Effect.orDie))
    })

    const update = Effect.fn("Blob.update")(function* (id: ID, input: { mime?: string; name?: string }) {
      const row = yield* find(id)
      yield* db
        .update(BlobTable)
        .set({
          ...(input.mime === undefined ? {} : { mime: input.mime }),
          ...(input.name === undefined ? {} : { name: input.name }),
          time_updated: Date.now(),
        })
        .where(eq(BlobTable.id, row.id))
        .run()
        .pipe(Effect.orDie)
      return toInfo(yield* find(id))
    })

    const remove = Effect.fn("Blob.remove")(function* (id: ID) {
      const row = yield* db.select().from(BlobTable).where(eq(BlobTable.id, id)).get().pipe(Effect.orDie)
      if (!row) return false
      yield* db.delete(BlobTable).where(eq(BlobTable.id, id)).run().pipe(Effect.orDie)
      return true
    })

    return Service.of({ list, get, content, create, update, remove })
  }),
)

export const node = makeGlobalNode({ service: Service, layer, deps: [Database.node] })
