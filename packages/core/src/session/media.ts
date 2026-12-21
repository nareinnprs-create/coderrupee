export * as SessionMedia from "./media"
export { SessionAsset } from "@coderrupee/schema/session-asset"

import { createHash } from "node:crypto"
import { eq, inArray } from "drizzle-orm"
import { Effect } from "effect"
import type { Database } from "../database/database"
import type { SessionMessage } from "@coderrupee/schema/session-message"
import type { Prompt } from "@coderrupee/schema/prompt"
import { MediaBlobTable } from "./sql"

type DatabaseService = Database.Interface["db"]

export const HASH_PATTERN = /^[0-9a-f]{64}$/

const DATA_URI = /^data:([^;,]+)[^,]*;base64,(.*)$/s

export const hashBytes = (raw: Uint8Array) => createHash("sha256").update(raw).digest("hex")

export function parseDataUri(uri: string) {
  const match = DATA_URI.exec(uri)
  if (!match) return undefined
  return { mime: match[1]!, data: new Uint8Array(Buffer.from(match[2]!, "base64")) }
}

export const read = Effect.fn("SessionMedia.read")(function* (db: DatabaseService, hash: string) {
  if (!HASH_PATTERN.test(hash)) return undefined
  const row = yield* db
    .select({ mime: MediaBlobTable.mime, data: MediaBlobTable.data })
    .from(MediaBlobTable)
    .where(eq(MediaBlobTable.hash, hash))
    .get()
    .pipe(Effect.orDie)
  if (!row) return undefined
  return { mime: row.mime, data: row.data instanceof Uint8Array ? row.data : Buffer.from(row.data) }
})

export const storePromptFiles = Effect.fn("SessionMedia.storePromptFiles")(function* (
  db: DatabaseService,
  files: ReadonlyArray<{ readonly uri: string }> | undefined,
) {
  if (!files?.length) return
  const pending = new Map<string, typeof MediaBlobTable.$inferInsert>()
  for (const file of files) {
    const parsed = parseDataUri(file.uri)
    if (!parsed) continue
    const hash = hashBytes(parsed.data)
    if (pending.has(hash)) continue
    pending.set(hash, {
      hash,
      mime: parsed.mime,
      bytes: parsed.data.byteLength,
      data: Buffer.from(parsed.data),
    })
  }
  if (pending.size === 0) return
  yield* db
    .insert(MediaBlobTable)
    .values([...pending.values()])
    .onConflictDoNothing()
    .run()
    .pipe(Effect.orDie)
})

const fileHash = (uri: string) => {
  const parsed = parseDataUri(uri)
  return parsed ? hashBytes(parsed.data) : undefined
}

export const rewriteFiles = <F extends { readonly uri: string }>(
  db: DatabaseService,
  files: ReadonlyArray<F> | undefined,
): Effect.Effect<ReadonlyArray<F> | undefined> => {
  if (!files?.length) return Effect.succeed(files)
  const entries = files.map((file) => ({ file, hash: fileHash(file.uri) }))
  const hashes = [...new Set(entries.flatMap((entry) => (entry.hash ? [entry.hash] : [])))]
  if (hashes.length === 0) return Effect.succeed(files)
  return db
    .select({ hash: MediaBlobTable.hash })
    .from(MediaBlobTable)
    .where(inArray(MediaBlobTable.hash, hashes))
    .all()
    .pipe(
      Effect.orDie,
      Effect.map((rows) => {
        const found = new Set(rows.map((row) => row.hash))
        return entries.map(({ file, hash }) => (hash && found.has(hash) ? { ...file, uri: `media:${hash}` } : file))
      }),
    )
}

export const rewriteMessage = (
  db: DatabaseService,
  message: SessionMessage.Message,
): Effect.Effect<SessionMessage.Message> => {
  if (message.type !== "user" || !message.files?.length) return Effect.succeed(message)
  return rewriteFiles(db, message.files).pipe(
    Effect.map((files) => (files === message.files ? message : { ...message, files })),
  )
}

export const rewriteMessages = (
  db: DatabaseService,
  messages: ReadonlyArray<SessionMessage.Message>,
): Effect.Effect<ReadonlyArray<SessionMessage.Message>> =>
  Effect.forEach(messages, (message) => rewriteMessage(db, message), { concurrency: 1 })

export const rewritePrompt = (db: DatabaseService, prompt: Prompt): Effect.Effect<Prompt> => {
  if (!prompt.files?.length) return Effect.succeed(prompt)
  return rewriteFiles(db, prompt.files).pipe(
    Effect.map((files) => (files === prompt.files ? prompt : { ...prompt, files })),
  )
}
