import { BlobService } from "@coderrupee/core/blob"
import { Config } from "@coderrupee/core/config"
import { Credential } from "@coderrupee/core/credential"
import { Database } from "@coderrupee/core/database/database"
import { EventV2 } from "@coderrupee/core/event"
import { ConfigFlag, InstructionEntry, SessionExtraEvent } from "@coderrupee/protocol/schema"
import { FSUtil } from "@coderrupee/core/fs-util"
import { Global } from "@coderrupee/core/global"
import { Integration } from "@coderrupee/core/integration"
import { Location } from "@coderrupee/core/location"
import { AbsolutePath } from "@coderrupee/core/schema"
import { SessionAsset, SessionMedia } from "@coderrupee/core/session/media"
import { SessionV2 } from "@coderrupee/core/session"
import { SessionInput } from "@coderrupee/core/session/input"
import { SessionMessage } from "@coderrupee/core/session/message"
import { MediaBlobTable } from "@coderrupee/core/session/sql"
import { DataMigrationTable } from "@coderrupee/core/data-migration.sql"
import {
  FileNotFoundError,
  InvalidRequestError,
  ResourceNotFoundError,
  ServiceUnavailableError,
  SessionNotFoundError,
} from "@coderrupee/protocol/errors"
import { DateTime, Effect, Schema } from "effect"
import { HttpServerResponse } from "effect/http"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import { eq, inArray } from "drizzle-orm"
import { spawn as spawnProcess } from "node:child_process"
import { existsSync } from "node:fs"
import { mkdir, readFile, realpath, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { Api } from "../api"
import { response } from "../location"
import { sessionLog } from "./session-log"

const sessionNotFound = (error: { sessionID: string }) =>
  Effect.fail(
    new SessionNotFoundError({ sessionID: error.sessionID, message: `Session not found: ${error.sessionID}` }),
  )

const stripJsonComments = (input: string) =>
  input.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1")

const mergeConfig = (base: Record<string, unknown>, patch: Record<string, unknown>): Record<string, unknown> => {
  const out: Record<string, unknown> = { ...base }
  for (const [key, value] of Object.entries(patch)) {
    const previous = out[key]
    if (
      value !== null &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      previous !== null &&
      typeof previous === "object" &&
      !Array.isArray(previous)
    ) {
      out[key] = mergeConfig(previous as Record<string, unknown>, value as Record<string, unknown>)
    } else {
      out[key] = value
    }
  }
  return out
}

const WellKnown = Schema.Struct({
  auth: Schema.Struct({
    command: Schema.Array(Schema.String),
    env: Schema.String,
  }),
})

const runCommand = (command: ReadonlyArray<string>) =>
  Effect.tryPromise({
    try: () =>
      new Promise<{ code: number | null; stdout: string; stderr: string }>((resolve, reject) => {
        const [file, ...args] = command
        if (!file) {
          reject(new Error("Command is empty"))
          return
        }
        const child = spawnProcess(file, args, { stdio: ["ignore", "pipe", "pipe"], windowsHide: true })
        let stdout = ""
        let stderr = ""
        child.stdout?.on("data", (chunk) => {
          stdout += chunk.toString()
        })
        child.stderr?.on("data", (chunk) => {
          stderr += chunk.toString()
        })
        child.on("error", reject)
        child.on("close", (code) => resolve({ code, stdout, stderr }))
      }),
    catch: (error) => (error instanceof Error ? error : new Error(String(error))),
  })

const writeContained = (input: { path: string; content: string; directory: string }) =>
  Effect.tryPromise({
    try: async () => {
      const target = path.resolve(input.path)
      const allowed = (root: string) => FSUtil.contains(path.resolve(root), target)
      if (!allowed(input.directory) && !allowed(os.tmpdir())) {
        throw new InvalidRequestError({ message: "Path escapes the location and temporary directory", field: "path" })
      }
      const parent = path.dirname(target)
      await mkdir(parent, { recursive: true })
      const realParent = await realpath(parent)
      if (!allowed(input.directory) && !FSUtil.contains(path.resolve(os.tmpdir()), realParent)) {
        throw new InvalidRequestError({ message: "Path escapes the location and temporary directory", field: "path" })
      }
      if (existsSync(target)) {
        const real = await realpath(target)
        if (!FSUtil.contains(path.resolve(input.directory), real) && !FSUtil.contains(path.resolve(os.tmpdir()), real)) {
          throw new InvalidRequestError({ message: "Path escapes the location and temporary directory", field: "path" })
        }
      }
      await writeFile(target, input.content)
      return { path: AbsolutePath.make(target) }
    },
    catch: (error) =>
      error instanceof InvalidRequestError
        ? error
        : new ServiceUnavailableError({ message: error instanceof Error ? error.message : String(error), service: "fs" }),
  }).pipe(
    Effect.catchTag("InvalidRequestError", (error) => Effect.fail(error)),
  )

export const ExperimentalHandler = HttpApiBuilder.group(Api, "server.experimental", (handlers) =>
  Effect.gen(function* () {
    const blobs = yield* BlobService.Service
    const events = yield* EventV2.Service
    const sessionSvc = yield* SessionV2.Service

    const readEntries = (metadata: Record<string, unknown> | undefined) => {
      const raw = metadata?.instructions
      const entries: InstructionEntry.Info[] = []
      if (raw && typeof raw === "object" && !Array.isArray(raw)) {
        for (const [storedKey, value] of Object.entries(raw as Record<string, unknown>)) {
          if (!storedKey.startsWith("api/")) continue
          const key = storedKey.slice(4)
          if (!/^[a-z0-9][a-z0-9._-]*$/u.test(key)) continue
          entries.push(InstructionEntry.Info.make({ key, value: value as InstructionEntry.Info["value"] }))
        }
      }
      return entries
    }

    return handlers
      .handle("experimental.session.log", (ctx) =>
        sessionLog({
          sessionID: ctx.params.sessionID,
          after: ctx.query.after,
          follow: ctx.query.follow,
        }),
      )
      .handle("experimental.session.asset.list", (ctx) =>
        response(
          Effect.gen(function* () {
            const session = yield* SessionV2.Service
            const database = yield* Database.Service
            yield* session.get(ctx.params.sessionID).pipe(
              Effect.catchTag("Session.NotFoundError", (error) =>
                Effect.fail(
                  new SessionNotFoundError({
                    sessionID: error.sessionID,
                    message: `Session not found: ${error.sessionID}`,
                  }),
                ),
              ),
            )
            const messages = yield* session.messages({ sessionID: ctx.params.sessionID }).pipe(Effect.orDie)
            const candidates = new Map<
              string,
              {
                readonly hash: string
                readonly messageID?: SessionMessage.ID
                readonly name?: string
                readonly mime: string
              }
            >()
            const collect = (
              files: ReadonlyArray<{ readonly uri: string; readonly mime: string; readonly name?: string }> | undefined,
              messageID?: SessionMessage.ID,
            ) => {
              if (!files?.length) return
              for (const file of files) {
                const parsed = SessionMedia.parseDataUri(file.uri)
                const hash = file.uri.startsWith("media:")
                  ? file.uri.slice(6)
                  : parsed
                    ? SessionMedia.hashBytes(parsed.data)
                    : undefined
                if (!hash || !SessionMedia.HASH_PATTERN.test(hash) || candidates.has(hash)) continue
                candidates.set(hash, {
                  hash,
                  ...(messageID === undefined ? {} : { messageID }),
                  ...(file.name === undefined ? {} : { name: file.name }),
                  mime: file.mime,
                })
              }
            }
            for (const message of messages) {
              if (message.type === "user") collect(message.files, message.id)
            }
            const pending = yield* SessionInput.pending(database.db, ctx.params.sessionID)
            for (const item of pending) {
              if (item.type === "user") collect(item.payload.files, item.id)
            }
            if (candidates.size === 0) return []
            const rows = yield* database.db
              .select({ hash: MediaBlobTable.hash, mime: MediaBlobTable.mime, bytes: MediaBlobTable.bytes })
              .from(MediaBlobTable)
              .where(inArray(MediaBlobTable.hash, [...candidates.keys()]))
              .all()
              .pipe(Effect.orDie)
            const blobs = new Map(rows.map((row) => [row.hash, row]))
            const type = ctx.query.type?.toLowerCase()
            return [...candidates.values()]
              .flatMap((candidate) => {
                const blob = blobs.get(candidate.hash)
                if (!blob) return []
                const mime = blob.mime || candidate.mime
                if (type && !mime.toLowerCase().startsWith(type)) return []
                if (ctx.query.hash && candidate.hash !== ctx.query.hash) return []
                return [
                  SessionAsset.Info.make({
                    sessionID: ctx.params.sessionID,
                    ...(candidate.messageID === undefined ? {} : { messageID: candidate.messageID }),
                    hash: SessionAsset.Hash.make(candidate.hash),
                    uri: `media:${candidate.hash}`,
                    mime,
                    bytes: blob.bytes,
                    ...(candidate.name === undefined ? {} : { name: candidate.name }),
                  }),
                ]
              })
              .toSorted((a, b) => a.hash.localeCompare(b.hash))
          }),
        ),
      )
      .handle("experimental.file.write", (ctx) =>
        Effect.gen(function* () {
          const location = yield* Location.Service
          return yield* response(
            writeContained({
              path: ctx.query.path,
              content: ctx.payload.content,
              directory: location.directory,
            }),
          )
        }),
      )
      .handle("experimental.integration.wellknown", (ctx) =>
        Effect.gen(function* () {
          const url = ctx.payload.url.replace(/\/+$/, "")
          if (!/^https?:\/\//.test(url)) {
            return yield* new InvalidRequestError({ message: "URL must use http or https", field: "url" })
          }
          const response = yield* Effect.tryPromise({
            try: () => fetch(`${url}/.well-known/coderrupee`, { signal: AbortSignal.timeout(15_000) }),
            catch: () => new InvalidRequestError({ message: "Failed to load well-known metadata", field: "url" }),
          })
          if (!response.ok) {
            return yield* new InvalidRequestError({
              message: `Failed to load well-known metadata: ${response.status}`,
              field: "url",
            })
          }
          const body = yield* Effect.tryPromise({
            try: () => response.json() as Promise<unknown>,
            catch: () => new InvalidRequestError({ message: "Invalid well-known metadata", field: "url" }),
          })
          const decoded = yield* Schema.decodeUnknownEffect(WellKnown)(body).pipe(
            Effect.mapError(
              () => new InvalidRequestError({ message: "Invalid well-known auth metadata", field: "url" }),
            ),
          )
          const result = yield* runCommand(decoded.auth.command).pipe(
            Effect.mapError(
              (error) => new InvalidRequestError({ message: `Failed to run auth command: ${error.message}` }),
            ),
          )
          if (result.code !== 0) {
            return yield* new InvalidRequestError({
              message: result.stderr.trim() || `Auth command exited with code ${result.code ?? "unknown"}`,
            })
          }
          const credentials = yield* Credential.Service
          yield* credentials.create({
            integrationID: Integration.ID.make("wellknown"),
            label: url,
            value: Credential.Key.make({ type: "key", key: result.stdout.trim() }),
          })
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle("experimental.migration.v1.status", () =>
        Effect.gen(function* () {
          const database = yield* Database.Service
          const row = yield* database.db
            .select()
            .from(DataMigrationTable)
            .where(eq(DataMigrationTable.name, "v1"))
            .get()
            .pipe(Effect.orDie)
          if (row) return { status: "completed" as const }
          if (existsSync(path.join(Global.Path.data, "storage"))) return { status: "required" as const }
          return { status: "completed" as const }
        }),
      )
      .handle("experimental.configUpdate", (ctx) =>
        Effect.gen(function* () {
          const dir = Global.Path.config
          const candidates = ["coderrupee.json", "coderrupee.jsonc"]
          const existing = candidates.find((file) => existsSync(path.join(dir, file)))
          const file = path.join(dir, existing ?? "coderrupee.json")
          const current = yield* Effect.tryPromise({
            try: () => readFile(file, "utf8"),
            catch: (error) => error as Error,
          }).pipe(Effect.orElseSucceed(() => ""))
          let parsed: Record<string, unknown> = {}
          if (current.trim()) {
            try {
              const value = JSON.parse(stripJsonComments(current))
              if (value && typeof value === "object" && !Array.isArray(value)) parsed = value as Record<string, unknown>
            } catch {
              return yield* new InvalidRequestError({
                message: `Existing config file is not valid JSON: ${file}`,
                field: "config",
              })
            }
          }
          const merged = mergeConfig(parsed, ctx.payload)
          yield* Effect.tryPromise({
            try: async () => {
              await mkdir(dir, { recursive: true })
              await writeFile(file, JSON.stringify(merged, null, 2) + "\n")
            },
            catch: (error) =>
              new ServiceUnavailableError({
                message: `Failed to write config: ${error instanceof Error ? error.message : String(error)}`,
                service: "config",
              }),
          })
          return { updated: true, config: merged }
        }),
      )
      .handle("experimental.flagGet", () =>
        Effect.gen(function* () {
          const config = yield* Config.Service
          const entries = yield* config.entries()
          const experimental = Config.latest(entries, "experimental")
          const flags: Record<string, boolean> = {}
          for (const key of Object.keys(ConfigFlag.registry)) {
            flags[key] = (experimental as Record<string, unknown> | undefined)?.[key] === true
          }
          if (experimental?.all_flags) {
            for (const key of Object.keys(ConfigFlag.registry)) {
              if (!ConfigFlag.optInOnly.has(key as keyof typeof ConfigFlag.registry)) flags[key] = true
            }
          }
          for (const [key, value] of Object.entries(experimental?.flags ?? {})) flags[key] = value
          return { flags }
        }),
      )
      .handle("experimental.sessionInstructionsList", (ctx) =>
        Effect.gen(function* () {
          const session = yield* sessionSvc.get(ctx.params.sessionID).pipe(Effect.catchTag("Session.NotFoundError", sessionNotFound))
          return { data: readEntries(session.metadata) }
        }),
      )
      .handle("experimental.sessionInstructionsSet", (ctx) =>
        Effect.gen(function* () {
          const session = yield* sessionSvc.get(ctx.params.sessionID).pipe(Effect.catchTag("Session.NotFoundError", sessionNotFound))
          const value = ctx.payload.value
          const bytes = Buffer.byteLength(JSON.stringify(value), "utf8")
          if (bytes > InstructionEntry.MaxValueBytes) {
            return yield* new InvalidRequestError({
              message: `Instruction entry exceeds ${InstructionEntry.MaxValueBytes} bytes`,
              field: "value",
            })
          }
          const metadata = session.metadata ?? {}
          const existing = metadata.instructions
          const instructions: Record<string, unknown> =
            existing && typeof existing === "object" && !Array.isArray(existing)
              ? { ...(existing as Record<string, unknown>) }
              : {}
          instructions[`api/${ctx.params.key}`] = value
          yield* sessionSvc
            .update({
              sessionID: ctx.params.sessionID,
              metadata: { ...metadata, instructions: instructions as never },
            })
            .pipe(Effect.catchTag("Session.NotFoundError", sessionNotFound))
          yield* events
            .publish(SessionExtraEvent.InstructionsUpdated, {
              sessionID: ctx.params.sessionID,
              timestamp: yield* DateTime.now,
              key: ctx.params.key,
              removed: false,
            })
            .pipe(Effect.ignore)
          return { data: InstructionEntry.Info.make({ key: ctx.params.key, value }) }
        }),
      )
      .handle("experimental.sessionInstructionsRemove", (ctx) =>
        Effect.gen(function* () {
          const session = yield* sessionSvc.get(ctx.params.sessionID).pipe(Effect.catchTag("Session.NotFoundError", sessionNotFound))
          const metadata = session.metadata ?? {}
          const existing = metadata.instructions
          const instructions: Record<string, unknown> =
            existing && typeof existing === "object" && !Array.isArray(existing)
              ? { ...(existing as Record<string, unknown>) }
              : {}
          delete instructions[`api/${ctx.params.key}`]
          yield* sessionSvc
            .update({
              sessionID: ctx.params.sessionID,
              metadata: { ...metadata, instructions: instructions as never },
            })
            .pipe(Effect.catchTag("Session.NotFoundError", sessionNotFound))
          yield* events
            .publish(SessionExtraEvent.InstructionsUpdated, {
              sessionID: ctx.params.sessionID,
              timestamp: yield* DateTime.now,
              key: ctx.params.key,
              removed: true,
            })
            .pipe(Effect.ignore)
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle("experimental.sessionContextUsage", (ctx) =>
        Effect.gen(function* () {
          const session = yield* sessionSvc.get(ctx.params.sessionID).pipe(Effect.catchTag("Session.NotFoundError", sessionNotFound))
          const messages = yield* sessionSvc
            .context(ctx.params.sessionID)
            .pipe(Effect.catchTag("Session.NotFoundError", sessionNotFound), Effect.catch(() => Effect.succeed([])))
          const tokens = session.tokens
          return {
            data: {
              messages: messages.length,
              tokens,
              contextTokens:
                tokens.input + tokens.output + tokens.reasoning + tokens.cache.read + tokens.cache.write,
              cost: session.cost,
            },
          }
        }),
      )
      .handle("experimental.sessionContextRaw", (ctx) =>
        Effect.gen(function* () {
          yield* sessionSvc.get(ctx.params.sessionID).pipe(Effect.catchTag("Session.NotFoundError", sessionNotFound))
          const messages = yield* sessionSvc
            .context(ctx.params.sessionID)
            .pipe(Effect.catchTag("Session.NotFoundError", sessionNotFound), Effect.catch(() => Effect.succeed([])))
          return { data: messages }
        }),
      )
      .handle("experimental.blobList", () =>
        Effect.gen(function* () {
          return { data: yield* blobs.list() }
        }),
      )
      .handle("experimental.blobGet", (ctx) =>
        Effect.gen(function* () {
          const blob = yield* blobs.get(ctx.params.blobID).pipe(
            Effect.catchTag("Blob.NotFoundError", (error) =>
              Effect.fail(
                new ResourceNotFoundError({
                  resource: "blob",
                  id: error.id,
                  message: `Blob not found: ${error.id}`,
                }),
              ),
            ),
          )
          return { data: blob }
        }),
      )
      .handleRaw("experimental.blobContent", (ctx) =>
        Effect.gen(function* () {
          const blob = yield* blobs.content(ctx.params.blobID).pipe(
            Effect.catchTag("Blob.NotFoundError", (error) =>
              Effect.fail(
                new FileNotFoundError({
                  path: `/api/experimental/blob/${error.id}/content`,
                  message: `Blob not found: ${error.id}`,
                }),
              ),
            ),
          )
          return HttpServerResponse.uint8Array(blob.data, {
            status: 200,
            contentType: blob.mime,
            headers: { "cache-control": "private, max-age=60", "x-content-type-options": "nosniff" },
          })
        }),
      )
      .handle("experimental.blobCreate", (ctx) =>
        Effect.gen(function* () {
          const data = yield* Effect.try({
            try: () => new Uint8Array(Buffer.from(ctx.payload.data, "base64")),
            catch: () => new InvalidRequestError({ message: "Invalid base64 blob data", field: "data" }),
          })
          const info = yield* blobs.create({
            mime: ctx.payload.mime,
            data,
            ...(ctx.payload.name === undefined ? {} : { name: ctx.payload.name }),
          })
          return { data: info }
        }),
      )
      .handle("experimental.blobUpdate", (ctx) =>
        Effect.gen(function* () {
          const info = yield* blobs.update(ctx.params.blobID, {
            ...(ctx.payload.mime === undefined ? {} : { mime: ctx.payload.mime }),
            ...(ctx.payload.name === undefined ? {} : { name: ctx.payload.name }),
          }).pipe(
            Effect.catchTag("Blob.NotFoundError", (error) =>
              Effect.fail(
                new ResourceNotFoundError({
                  resource: "blob",
                  id: error.id,
                  message: `Blob not found: ${error.id}`,
                }),
              ),
            ),
          )
          return { data: info }
        }),
      )
      .handle("experimental.blobRemove", (ctx) =>
        Effect.gen(function* () {
          const removed = yield* blobs.remove(ctx.params.blobID)
          if (!removed) {
            return yield* new ResourceNotFoundError({
              resource: "blob",
              id: ctx.params.blobID,
              message: `Blob not found: ${ctx.params.blobID}`,
            })
          }
          return HttpApiSchema.NoContent.make()
        }),
      )
  }),
)

