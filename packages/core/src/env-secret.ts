export * as EnvSecret from "./env-secret"

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto"
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import { and, asc, eq, isNull, or } from "drizzle-orm"
import { Context, DateTime, Effect, Layer, Schema } from "effect"
import { EnvSecret as EnvSecretSchema } from "@coderrupee/schema/secret"
import { Database } from "./database/database"
import { EventV2 } from "./event"
import { Global } from "./global"
import { makeGlobalNode } from "./effect/app-node"
import { EnvSecretTable } from "./secret/sql"

export const ID = EnvSecretSchema.ID
export type ID = EnvSecretSchema.ID
export const Summary = EnvSecretSchema.Summary
export type Summary = EnvSecretSchema.Summary
export const Metadata = EnvSecretSchema.Metadata
export type Metadata = EnvSecretSchema.Metadata
export const Scope = EnvSecretSchema.Scope
export type Scope = EnvSecretSchema.Scope
export const SetInput = EnvSecretSchema.SetInput
export type SetInput = EnvSecretSchema.SetInput

export class NotFoundError extends Schema.TaggedError<NotFoundError>()("EnvSecret.NotFoundError", {
  id: EnvSecretSchema.ID,
}) {}

export class InvalidNameError extends Schema.TaggedError<InvalidNameError>()("EnvSecret.InvalidNameError", {
  name: Schema.String,
}) {}

export class InvalidScopeError extends Schema.TaggedError<InvalidScopeError>()("EnvSecret.InvalidScopeError", {
  message: Schema.String,
}) {}

export interface Interface {
  readonly list: (input?: { scope?: EnvSecretSchema.Scope; projectID?: string }) => Effect.Effect<Summary[]>
  readonly get: (id: ID) => Effect.Effect<Metadata, NotFoundError>
  readonly set: (input: SetInput) => Effect.Effect<Metadata, InvalidScopeError>
  readonly remove: (id: ID) => Effect.Effect<boolean>
  /** Internal use only: never expose through list/get API responses. */
  readonly getValue: (id: ID) => Effect.Effect<string | undefined>
  /** Resolves global and optional project secrets for shell/pty environment injection. */
  readonly resolve: (input?: { projectID?: string }) => Effect.Effect<Record<string, string>>
  /** Best-effort scrubbing of known secret values from tool output and logs. */
  readonly scrub: (text: string) => Effect.Effect<string>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/v2/EnvSecret") {}

const keyFile = () => path.join(Global.Path.data, "secrets", "vault.key")

function loadKey(): Buffer {
  const env = process.env.CODERRUPEE_ENV_SECRET_KEY
  if (env) {
    const raw = Buffer.from(env, "hex")
    if (raw.length === 32) return raw
  }
  const file = keyFile()
  if (existsSync(file)) {
    const raw = Buffer.from(readFileSync(file, "utf8").trim(), "hex")
    if (raw.length === 32) return raw
  }
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
  const key = randomBytes(32)
  writeFileSync(file, key.toString("hex"), { mode: 0o600 })
  try {
    chmodSync(file, 0o600)
  } catch {}
  return key
}

export function encrypt(value: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", loadKey(), iv)
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()])
  return {
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
    ciphertext: ciphertext.toString("base64"),
  }
}

export function decrypt(input: { iv: string; tag: string; ciphertext: string }) {
  const decipher = createDecipheriv("aes-256-gcm", loadKey(), Buffer.from(input.iv, "base64"))
  decipher.setAuthTag(Buffer.from(input.tag, "base64"))
  return Buffer.concat([
    decipher.update(Buffer.from(input.ciphertext, "base64")),
    decipher.final(),
  ]).toString("utf8")
}

const mask = () => "********"
const validName = /^[A-Za-z_][A-Za-z0-9_]*$/

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const { db } = yield* Database.Service
    const events = yield* EventV2.Service

    const toSummary = (row: typeof EnvSecretTable.$inferSelect): Summary => ({
      id: row.id,
      name: row.name,
      scope: row.scope,
      ...(row.project_id === null ? {} : { projectID: row.project_id }),
      masked: mask(),
      bytes: row.bytes,
      time: {
        created: DateTime.makeUnsafe(row.time_created),
        updated: DateTime.makeUnsafe(row.time_updated),
      },
    })

    const find = (id: ID) =>
      db
        .select()
        .from(EnvSecretTable)
        .where(eq(EnvSecretTable.id, id))
        .get()
        .pipe(Effect.orDie, Effect.flatMap((row) => (row ? Effect.succeed(row) : Effect.fail(new NotFoundError({ id })))))

    const list = Effect.fn("EnvSecret.list")(function* (input?: { scope?: EnvSecretSchema.Scope; projectID?: string }) {
      const rows = yield* db
        .select()
        .from(EnvSecretTable)
        .where(
          input?.scope
            ? and(
                eq(EnvSecretTable.scope, input.scope),
                input.scope === "project" && input.projectID
                  ? eq(EnvSecretTable.project_id, input.projectID)
                  : undefined,
              )
            : input?.projectID
              ? or(isNull(EnvSecretTable.project_id), eq(EnvSecretTable.project_id, input.projectID))
              : undefined,
        )
        .orderBy(asc(EnvSecretTable.name), asc(EnvSecretTable.id))
        .all()
        .pipe(Effect.orDie)
      return rows.map(toSummary)
    })

    const get = Effect.fn("EnvSecret.get")(function* (id: ID) {
      return toSummary(yield* find(id))
    })

    const set = Effect.fn("EnvSecret.set")(function* (input: SetInput) {
      if (!validName.test(input.name)) return yield* Effect.die(new Error(`Invalid environment secret name: ${input.name}`))
      const scope = input.scope ?? "global"
      if (scope === "project" && (!input.projectID || input.projectID.trim() === "")) {
        return yield* new InvalidScopeError({ message: "Project-scoped secrets require a projectID" })
      }
      const projectID = scope === "project" ? input.projectID!.trim() : null
      const now = Date.now()
      const existing = yield* db
        .select()
        .from(EnvSecretTable)
        .where(
          and(
            eq(EnvSecretTable.name, input.name),
            eq(EnvSecretTable.scope, scope),
            projectID === null ? isNull(EnvSecretTable.project_id) : eq(EnvSecretTable.project_id, projectID),
          ),
        )
        .get()
        .pipe(Effect.orDie)
      const sealed = encrypt(input.value)
      const bytes = Buffer.byteLength(input.value, "utf8")
      const id = existing?.id ?? EnvSecretSchema.ID.create()
      if (existing) {
        yield* db
          .update(EnvSecretTable)
          .set({ ...sealed, bytes, time_updated: now })
          .where(eq(EnvSecretTable.id, id))
          .run()
          .pipe(Effect.orDie)
      } else {
        yield* db
          .insert(EnvSecretTable)
          .values({
            id,
            name: input.name,
            scope,
            project_id: projectID,
            ...sealed,
            bytes,
            time_created: now,
            time_updated: now,
          })
          .run()
          .pipe(Effect.orDie)
      }
      yield* events
        .publish(EnvSecretSchema.Event.Updated, {
          id,
          name: input.name,
          scope,
          ...(projectID === null ? {} : { projectID }),
          removed: false,
        })
        .pipe(Effect.ignore)
      return toSummary(yield* find(id).pipe(Effect.orDie))
    })

    const remove = Effect.fn("EnvSecret.remove")(function* (id: ID) {
      const row = yield* db.select().from(EnvSecretTable).where(eq(EnvSecretTable.id, id)).get().pipe(Effect.orDie)
      if (!row) return false
      yield* db.delete(EnvSecretTable).where(eq(EnvSecretTable.id, id)).run().pipe(Effect.orDie)
      yield* events
        .publish(EnvSecretSchema.Event.Updated, {
          id: row.id,
          name: row.name,
          scope: row.scope,
          ...(row.project_id === null ? {} : { projectID: row.project_id }),
          removed: true,
        })
        .pipe(Effect.ignore)
      return true
    })

    const getValue = Effect.fn("EnvSecret.getValue")(function* (id: ID) {
      const row = yield* db.select().from(EnvSecretTable).where(eq(EnvSecretTable.id, id)).get().pipe(Effect.orDie)
      if (!row) return undefined
      return decrypt({ iv: row.iv, tag: row.tag, ciphertext: row.ciphertext })
    })

    const resolve = Effect.fn("EnvSecret.resolve")(function* (input?: { projectID?: string }) {
      const rows = yield* db
        .select()
        .from(EnvSecretTable)
        .where(
          input?.projectID
            ? // global plus this project
              undefined
            : eq(EnvSecretTable.scope, "global"),
        )
        .all()
        .pipe(Effect.orDie)
      const result: Record<string, string> = {}
      for (const row of rows) {
        if (row.scope === "project" && row.project_id !== input?.projectID) continue
        result[row.name] = decrypt({ iv: row.iv, tag: row.tag, ciphertext: row.ciphertext })
      }
      return result
    })

    const scrub = Effect.fn("EnvSecret.scrub")(function* (text: string) {
      if (!text) return text
      const rows = yield* db.select().from(EnvSecretTable).all().pipe(Effect.orDie)
      let out = text
      for (const row of rows) {
        const value = decrypt({ iv: row.iv, tag: row.tag, ciphertext: row.ciphertext })
        if (value.length >= 3 && out.includes(value)) out = out.split(value).join(`[REDACTED:${row.name}]`)
      }
      return out
    })

    return Service.of({ list, get, set, remove, getValue, resolve, scrub })
  }),
)

export const node = makeGlobalNode({ service: Service, layer, deps: [Database.node, EventV2.node] })
