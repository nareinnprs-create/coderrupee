import { ArtifactStore } from "@coderrupee/core/artifact"
import { BlobService } from "@coderrupee/core/blob"
import { SessionStats } from "@coderrupee/core/session/stats"
import { SessionTransfer } from "@coderrupee/core/session/transfer"
import { Config } from "@coderrupee/core/config"
import { Credential } from "@coderrupee/core/credential"
import { Database } from "@coderrupee/core/database/database"
import { EventV2, setOpenCodeEventAliases } from "@coderrupee/core/event"
import {
  Artifact as ArtifactSchema,
  ConfigFlag,
  ConfigSchema,
  InstructionEntry,
  SessionContextUsage,
  SessionExtraEvent,
} from "@coderrupee/protocol/schema"
import { FSUtil } from "@coderrupee/core/fs-util"
import { Global } from "@coderrupee/core/global"
import { Integration } from "@coderrupee/core/integration"
import { Location } from "@coderrupee/core/location"
import { LocationServiceMap } from "@coderrupee/core/location-services"
import { AbsolutePath } from "@coderrupee/core/schema"
import { SessionAsset, SessionMedia } from "@coderrupee/core/session/media"
import { SessionV2 } from "@coderrupee/core/session"
import { SessionInput } from "@coderrupee/core/session/input"
import { SessionMessage } from "@coderrupee/core/session/message"
import { MediaBlobTable } from "@coderrupee/core/session/sql"
import { DataMigrationTable } from "@coderrupee/core/data-migration.sql"
import {
  ConflictError,
  FileNotFoundError,
  InvalidRequestError,
  ResourceNotFoundError,
  ServiceUnavailableError,
  SessionNotFoundError,
  UnknownError,
} from "@coderrupee/protocol/errors"
import { DateTime, Effect, RcMap, Schema } from "effect"
import { createHash } from "node:crypto"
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
import { stripPreservedSecrets } from "./redact"
import { sessionLog } from "./session-log"

const sessionNotFound = (error: { sessionID: string }) =>
  Effect.fail(
    new SessionNotFoundError({ sessionID: error.sessionID, message: `Session not found: ${error.sessionID}` }),
  )

function validateConfig(value: unknown) {
  return Config.validateConfig(value)
}

function canonicalPatch(input: unknown, existing?: unknown) {
  return Config.canonicalizePatch(stripPreservedSecrets(input), existing)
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
    const transfer = yield* SessionTransfer.Service
    const stats = yield* SessionStats.Service
    const locations = yield* LocationServiceMap.Service

    const artifactNotFound = (error: ArtifactStore.NotFoundError) =>
      new ResourceNotFoundError({ resource: "artifact", id: error.artifactID, message: error.message })
    const artifactError = (error: unknown) =>
      error instanceof ArtifactStore.NotFoundError
        ? artifactNotFound(error)
        : error instanceof InvalidRequestError
          ? error
          : new InvalidRequestError({
              message: error instanceof Error ? error.message : String(error),
              field: "artifact",
            })
    const artifactDirectory = () =>
      Effect.flatMap(Location.Service, (location) => Effect.succeed(location.directory))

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
                readonly id: string
                readonly hash: string
                readonly messageID: SessionMessage.ID
                readonly name?: string
                readonly mime: string
                readonly createdAt: number
              }
            >()
            const collect = (
              files: ReadonlyArray<{ readonly uri: string; readonly mime: string; readonly name?: string }> | undefined,
              messageID: SessionMessage.ID,
              createdAt: number,
            ) => {
              if (!files?.length) return
              let slot = 0
              for (const file of files) {
                const index = slot++
                const parsed = SessionMedia.parseDataUri(file.uri)
                const hash = file.uri.startsWith("media:")
                  ? file.uri.slice(6)
                  : parsed
                    ? SessionMedia.hashBytes(parsed.data)
                    : undefined
                if (!hash || !SessionMedia.HASH_PATTERN.test(hash) || candidates.has(hash)) continue
                candidates.set(hash, {
                  id: `${messageID}:file:${index}`,
                  hash,
                  messageID,
                  ...(file.name === undefined ? {} : { name: file.name }),
                  mime: file.mime,
                  createdAt,
                })
              }
            }
            for (const message of messages) {
              if (message.type === "user") {
                const created = DateTime.toEpochMillis(message.time.created)
                collect(message.files, message.id, created)
              }
            }
            const pending = yield* SessionInput.pending(database.db, ctx.params.sessionID)
            for (const item of pending) {
              if (item.type === "user") {
                collect(item.payload.files, item.id, DateTime.toEpochMillis(item.time.created))
              }
            }
            const assetType = (mime: string): SessionAsset.Type | undefined => {
              const value = mime.toLowerCase()
              if (value.startsWith("image/")) return "image"
              if (value.startsWith("video/")) return "video"
              if (value.startsWith("audio/")) return "audio"
              if (
                value === "application/pdf" ||
                value.includes("zip") ||
                value.includes("officedocument") ||
                value.includes("opendocument") ||
                value.includes("epub") ||
                value.includes("rtf")
              )
                return "document"
              return undefined
            }
            const rows =
              candidates.size === 0
                ? []
                : yield* database.db
                    .select({ hash: MediaBlobTable.hash, mime: MediaBlobTable.mime, bytes: MediaBlobTable.bytes })
                    .from(MediaBlobTable)
                    .where(inArray(MediaBlobTable.hash, [...candidates.keys()]))
                    .all()
                    .pipe(Effect.orDie)
            const blobs = new Map(rows.map((row) => [row.hash, row]))
            const requestedTypes = (Array.isArray(ctx.query.type) ? ctx.query.type : ctx.query.type ? [ctx.query.type] : [])
              .map((item) => item.toLowerCase())
            const all = [...candidates.values()]
              .flatMap((candidate) => {
                const blob = blobs.get(candidate.hash)
                if (!blob) return []
                const mime = blob.mime || candidate.mime
                const type = assetType(mime)
                if (!type) return []
                if (requestedTypes.length && !requestedTypes.some((item) => item === type || mime.toLowerCase().startsWith(item)))
                  return []
                if (ctx.query.hash && candidate.hash !== ctx.query.hash) return []
                if (ctx.query.source && ctx.query.source !== "user") return []
                if (ctx.query.messageID && candidate.messageID !== ctx.query.messageID) return []
                const updated = candidate.createdAt
                return [
                  SessionAsset.Info.make({
                    id: candidate.id,
                    sessionID: ctx.params.sessionID,
                    messageID: candidate.messageID,
                    source: "user",
                    type,
                    mime,
                    key: `sha256:${candidate.hash}`,
                    ...(candidate.name === undefined ? {} : { name: candidate.name }),
                    bytes: blob.bytes,
                    hash: SessionAsset.Hash.make(candidate.hash),
                    uri: `media:${candidate.hash}`,
                    time: { created: candidate.createdAt, updated },
                  }),
                ]
              })
              .toSorted((a, b) => {
                const direction = ctx.query.order === "desc" ? -1 : 1
                const time = (a.time.created - b.time.created) * direction
                return time !== 0 ? time : a.id.localeCompare(b.id) * direction
              })
            const distinct = ctx.query.distinct
              ? all.filter((item, index) => all.findIndex((other) => other.key === item.key) === index)
              : all
            const counts = {
              image: distinct.filter((item) => item.type === "image").length,
              video: distinct.filter((item) => item.type === "video").length,
              audio: distinct.filter((item) => item.type === "audio").length,
              document: distinct.filter((item) => item.type === "document").length,
            }
            const limit = Math.max(1, Math.floor(ctx.query.limit ?? 100))
            let offset = 0
            if (ctx.query.cursor) {
              const decoded = Number.parseInt(Buffer.from(ctx.query.cursor, "base64url").toString("utf8"), 10)
              if (Number.isFinite(decoded) && decoded >= 0) offset = decoded
            }
            const page = distinct.slice(offset, offset + limit)
            const next = offset + limit < distinct.length ? Buffer.from(String(offset + limit)).toString("base64url") : null
            return {
              data: page,
              cursor: { next },
              ...(ctx.query.counts ? { counts } : {}),
            }
          }),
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
          const candidates = ["coderrupee.jsonc", "coderrupee.json", "config.json"]
          const existing = candidates.find((file) => existsSync(path.join(dir, file)))
          const file = path.join(dir, existing ?? "coderrupee.jsonc")
          const current = yield* Effect.tryPromise({
            try: () => readFile(file, "utf8"),
            catch: (error) => error as Error,
          }).pipe(Effect.orElseSucceed(() => ""))
          const before = current.trim() ? current : "{}"
          const parsed = yield* Effect.try({
            try: () => Config.parseJsonc(before),
            catch: () =>
              new InvalidRequestError({
                message: `Existing config file is not valid JSONC: ${file}`,
                field: "config",
              }),
          })
          if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
            return yield* new InvalidRequestError({
              message: `Existing config file is not a JSON object: ${file}`,
              field: "config",
            })
          }
          const patch = canonicalPatch(ctx.payload, parsed)
          let base = before
          if (Object.hasOwn(patch, "provider")) {
            const migration = Config.migrateProvidersPatch(parsed)
            if (migration) base = Config.patchJsonc(before, migration)
          }
          const updated = Config.patchJsonc(base, patch)
          const merged = yield* Effect.try({
            try: () => Config.parseJsonc(updated),
            catch: () =>
              new InvalidRequestError({
                message: "Config patch produced invalid JSONC",
                field: "config",
              }),
          })
          if (!validateConfig(merged)) {
            return yield* new InvalidRequestError({ message: "Invalid configuration", field: "config" })
          }
          yield* Effect.tryPromise({
            try: async () => {
              await mkdir(dir, { recursive: true })
              await writeFile(file, updated)
            },
            catch: (error) =>
              new ServiceUnavailableError({
                message: `Failed to write config: ${error instanceof Error ? error.message : String(error)}`,
                service: "config",
              }),
          })
          const experimental = ctx.payload.experimental
          if (experimental && typeof experimental === "object" && !Array.isArray(experimental)) {
            const fields = experimental as Record<string, unknown>
            const value =
              typeof fields.coderrupee_event_aliases === "boolean"
                ? fields.coderrupee_event_aliases
                : fields.opencode_event_aliases
            if (typeof value === "boolean") setOpenCodeEventAliases(value)
          }
          const location = yield* Location.Service
          const keys = Array.from(yield* RcMap.keys(locations.rcMap).pipe(Effect.orDie))
          const currentRef = Location.Ref.make({ directory: location.directory, workspaceID: location.workspaceID })
          const refs = keys.some(
            (ref) => ref.directory === currentRef.directory && ref.workspaceID === currentRef.workspaceID,
          )
            ? keys
            : [...keys, currentRef]
          yield* Effect.forEach(refs, (ref) => locations.invalidate(ref), { discard: true })
          yield* events.publish(ConfigSchema.Event.Updated, {}).pipe(Effect.ignore)
          return HttpApiSchema.NoContent.make()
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
          return yield* response(Effect.succeed(flags))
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
          const hash = createHash("sha256").update(JSON.stringify(value)).digest("hex")
          yield* events
            .publish(SessionExtraEvent.InstructionsUpdated, {
              sessionID: ctx.params.sessionID,
              delta: { [`api/${ctx.params.key}`]: hash } as never,
              text: JSON.stringify(value),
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
              delta: { [`api/${ctx.params.key}`]: "removed" } as never,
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
          const database = yield* Database.Service
          const throughSeq = Math.max(0, yield* EventV2.latestSequence(database.db, ctx.params.sessionID))
          const tokens = session.tokens
          const total =
            tokens.input + tokens.output + tokens.reasoning + tokens.cache.read + tokens.cache.write
          const contextTokens = Math.max(0, Math.floor(total))
          const cacheTokens = {
            input: Math.max(0, Math.floor(tokens.input)),
            cacheRead: Math.max(0, Math.floor(tokens.cache.read)),
            cacheWrite: Math.max(0, Math.floor(tokens.cache.write)),
          }
          const assistantCount = messages.filter((message) => message.type === "assistant").length
          const info: SessionContextUsage.Info = {
            sessionID: ctx.params.sessionID,
            throughSeq,
            compacted: messages.some((message) => message.type === "compaction"),
            compactionCount: messages.filter((message) => message.type === "compaction").length,
            estimatedTotal: contextTokens,
            window: {
              measured: contextTokens,
              limit: 0,
              lastOutput: Math.max(0, Math.floor(tokens.output)),
              lastReasoning: Math.max(0, Math.floor(tokens.reasoning)),
              ...(session.model ? { model: session.model } : {}),
            },
            cache: { last: cacheTokens, session: cacheTokens, misses: 0 },
            media: { count: 0, bytes: 0 },
            prompt: { source: "estimated", system: [], tools: [] },
            buckets: [
              {
                id: "chat",
                tokens: contextTokens,
                count: messages.length,
                items: [],
              },
            ],
            steps: [],
            messages: messages.length,
            tokens,
            contextTokens,
            cost: session.cost,
          }
          return { data: info }
        }),
      )
      .handle("experimental.sessionContextRaw", (ctx) =>
        Effect.gen(function* () {
          yield* sessionSvc.get(ctx.params.sessionID).pipe(Effect.catchTag("Session.NotFoundError", sessionNotFound))
          const messages = yield* sessionSvc
            .context(ctx.params.sessionID)
            .pipe(Effect.catchTag("Session.NotFoundError", sessionNotFound), Effect.catch(() => Effect.succeed([])))
          const database = yield* Database.Service
          const throughSeq = Math.max(0, yield* EventV2.latestSequence(database.db, ctx.params.sessionID))
          let offsetTokens = 0
          const parts: SessionContextUsage.RawPart[] = messages.map((message, index) => {
            const text =
              message.type === "user" || message.type === "assistant" || message.type === "system" || message.type === "synthetic"
                ? message.type === "assistant"
                  ? message.content
                      .filter((part) => part.type === "text")
                      .map((part) => part.text)
                      .join("\n")
                  : message.text
                : ""
            const chars = text.length
            const tokens = Math.ceil(chars / 4)
            const part: SessionContextUsage.RawPart = {
              index,
              slot: "messages",
              wire: "message",
              role:
                message.type === "assistant"
                  ? "assistant"
                  : message.type === "system" || message.type === "synthetic"
                    ? "system"
                    : message.type === "shell"
                      ? "tool"
                      : "user",
              category: "chat",
              title: message.type,
              chars,
              tokens,
              offsetTokens,
              ref: { kind: "message", messageID: message.id },
            }
            offsetTokens += tokens
            return part
          })
          const data: SessionContextUsage.RawInfo = {
            sessionID: ctx.params.sessionID,
            throughSeq,
            source: "estimated",
            measuredPrompt: offsetTokens,
            parts,
            messages,
          }
          return { data }
        }),
      )
      .handle("experimental.sessionSkill", (ctx) =>
        Effect.gen(function* () {
          yield* sessionSvc
            .skill({
              sessionID: ctx.params.sessionID,
              skill: String(ctx.payload.id),
              resume: ctx.payload.resume ?? undefined,
            })
            .pipe(
              Effect.catchTag("Session.NotFoundError", sessionNotFound),
              Effect.mapError((error) =>
                error instanceof InvalidRequestError
                  ? error
                  : new InvalidRequestError({ message: `Skill activation failed: ${String(error)}`, field: "id" }),
              ),
            )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle("experimental.location.scratch", () =>
        Effect.gen(function* () {
          const directory = path.join(Global.Path.data, "scratch", `scratch-${crypto.randomUUID().slice(0, 12)}`)
          yield* Effect.tryPromise({
            try: () => mkdir(directory, { recursive: true }),
            catch: (error) =>
              new ServiceUnavailableError({
                message: `Failed to create scratch location: ${error instanceof Error ? error.message : String(error)}`,
                service: "location",
              }),
          })
          return { directory: AbsolutePath.make(directory) }
        }),
      )
      .handle("experimental.session.stats", (ctx) =>
        Effect.gen(function* () {
          const data = yield* stats
            .get({
              from: ctx.query.from,
              to: ctx.query.to,
              projectID: ctx.query.project,
              timezone: ctx.query.timezone,
              tools: ctx.query.tools,
            })
            .pipe(
              Effect.catchTag("SessionStats.InvalidRangeError", (error) =>
                Effect.fail(
                  new InvalidRequestError({
                    message: `Invalid stats range: from ${error.from} is not before to ${error.to}`,
                    field: "from",
                  }),
                ),
              ),
            )
          return { data }
        }),
      )
      .handle("experimental.session.import", (ctx) =>
        Effect.gen(function* () {
          const data = yield* transfer
            .import({
              data: { info: ctx.payload.info, messages: ctx.payload.messages },
              location: ctx.payload.location ?? { directory: AbsolutePath.make(process.cwd()) },
            })
            .pipe(
              Effect.catchTag(
                "SessionTransfer.ImportConflictError",
                (error) =>
                  new ConflictError({
                    message: `Session already exists: ${error.sessionID}`,
                    resource: error.sessionID,
                  }),
              ),
            )
          return { data }
        }),
      )
      .handle("experimental.session.export", (ctx) =>
        Effect.gen(function* () {
          const data = yield* transfer.export({ sessionID: ctx.params.sessionID, sanitize: ctx.query.sanitize }).pipe(
            Effect.catchTag("Session.NotFoundError", sessionNotFound),
            Effect.catchTag("Session.MessageDecodeError", (error) =>
              Effect.fail(
                new UnknownError({
                  message: `Failed to decode session message ${error.messageID}`,
                }),
              ),
            ),
          )
          return { data }
        }),
      )
      .handle("experimental.session.wait", (ctx) =>
        Effect.gen(function* () {
          yield* sessionSvc.wait(ctx.params.sessionID).pipe(
            Effect.catchTag("Session.NotFoundError", sessionNotFound),
            Effect.catchTag("Session.OperationUnavailableError", (error) =>
              Effect.fail(new ServiceUnavailableError({ message: error.message ?? "Wait unavailable", service: "session" })),
            ),
          )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle("experimental.artifacts.list", (ctx) =>
        response(
          Effect.gen(function* () {
            const directory = yield* artifactDirectory()
            const data = yield* ArtifactStore.list(directory, {
              ...(ctx.query.sessionID === undefined ? {} : { sessionID: ctx.query.sessionID }),
              ...(ctx.query.provider === undefined ? {} : { provider: ctx.query.provider }),
            }).pipe(Effect.mapError(artifactError))
            return data
          }),
        ),
      )
      .handle("experimental.artifacts.providers", () =>
        response(Effect.succeed(ArtifactStore.providers())),
      )
      .handle("experimental.artifacts.create", (ctx) =>
        response(
          Effect.gen(function* () {
            const directory = yield* artifactDirectory()
            const info = yield* ArtifactStore.create(directory, ctx.payload).pipe(Effect.mapError(artifactError))
            yield* events.publish(ArtifactSchema.Event.Updated, {}).pipe(Effect.ignore)
            return info
          }),
        ),
      )
      .handle("experimental.artifacts.get", (ctx) =>
        response(
          Effect.gen(function* () {
            const directory = yield* artifactDirectory()
            const content = yield* ArtifactStore.get(directory, ctx.params.artifactID).pipe(
              Effect.mapError((error) =>
                error instanceof ArtifactStore.NotFoundError
                  ? new FileNotFoundError({
                      path: `/api/experimental/artifacts/${ctx.params.artifactID}`,
                      message: error.message,
                    })
                  : artifactError(error),
              ),
            )
            return content
          }),
        ),
      )
      .handle("experimental.artifacts.update", (ctx) =>
        response(
          Effect.gen(function* () {
            const directory = yield* artifactDirectory()
            const info = yield* ArtifactStore.update(directory, ctx.params.artifactID, ctx.payload).pipe(
              Effect.mapError(artifactError),
            )
            yield* events.publish(ArtifactSchema.Event.Updated, {}).pipe(Effect.ignore)
            return info
          }),
        ),
      )
      .handle("experimental.artifacts.delete", (ctx) =>
        Effect.gen(function* () {
          const directory = yield* artifactDirectory()
          const removed = yield* ArtifactStore.remove(directory, ctx.params.artifactID).pipe(
            Effect.mapError(artifactError),
          )
          if (!removed) {
            return yield* new ResourceNotFoundError({
              resource: "artifact",
              id: ctx.params.artifactID,
              message: `Artifact not found: ${ctx.params.artifactID}`,
            })
          }
          yield* events.publish(ArtifactSchema.Event.Updated, {}).pipe(Effect.ignore)
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handleRaw("experimental.artifacts.view", (ctx) =>
        Effect.gen(function* () {
          const directory = yield* artifactDirectory()
          const url = new URL(ctx.request.url, "http://localhost")
          const marker = `/api/experimental/artifacts/${ctx.params.artifactID}/view/`
          const raw = url.pathname.startsWith(marker) ? url.pathname.slice(marker.length) : ""
          const file = raw ? decodeURIComponent(raw) : undefined
          const result = yield* ArtifactStore.view(directory, ctx.params.artifactID, file).pipe(
            Effect.mapError((error) =>
              error instanceof ArtifactStore.NotFoundError
                ? new FileNotFoundError({
                    path: `/api/experimental/artifacts/${ctx.params.artifactID}/view/${file ?? ""}`,
                    message: error.message,
                  })
                : artifactError(error),
            ),
          )
          return HttpServerResponse.uint8Array(result.bytes, {
            status: 200,
            contentType: result.mime,
            headers: { "cache-control": "private, max-age=60", "x-content-type-options": "nosniff" },
          })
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

