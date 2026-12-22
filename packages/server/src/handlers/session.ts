import { SessionV2 } from "@coderrupee/core/session"
import { Form } from "@coderrupee/core/form"
import { BackgroundJob } from "@coderrupee/core/background-job"
import { SessionTransfer } from "@coderrupee/core/session/transfer"
import { SessionMessage } from "@coderrupee/core/session/message"
import { Database } from "@coderrupee/core/database/database"
import { SessionInput } from "@coderrupee/core/session/input"
import { SessionMedia } from "@coderrupee/core/session/media"
import { SessionTable } from "@coderrupee/core/session/sql"
import { eq } from "drizzle-orm"
import { Cause, DateTime, Effect, Stream } from "effect"
import { HttpServerRequest } from "effect/http"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import { Api } from "../api"
import { wantsMediaRefs } from "../media-uri"
import { SessionsCursor } from "@coderrupee/protocol/groups/session"
import {
  ConflictError,
  FormAlreadySettledError,
  FormInvalidAnswerError,
  FormNotFoundError,
  InvalidCursorError,
  InvalidRequestError,
  MessageNotFoundError,
  ServiceUnavailableError,
  SessionNotFoundError,
  UnknownError,
} from "@coderrupee/protocol/errors"
import { AbsolutePath } from "@coderrupee/core/schema"
import { CommandV2 } from "@coderrupee/core/command"
import { AgentV2 } from "@coderrupee/core/agent"
import { SessionRunner } from "@coderrupee/core/session/runner"
import { SessionEnvironment } from "@coderrupee/core/session/environment"
import { Location } from "@coderrupee/core/location"
import { Shell } from "@coderrupee/core/shell"
import { sessionLog } from "./session-log"

const DefaultSessionsLimit = 50
const DefaultSessionHistoryLimit = 50

type Marker = { id: string; messageID: SessionMessage.ID; created: number }

const isMarker = (value: unknown): value is Marker =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as Marker).id === "string" &&
  typeof (value as Marker).messageID === "string" &&
  typeof (value as Marker).created === "number"

// Checkpoint markers are stored in session metadata under `checkpoints`, either as a
// JSON string or an already-parsed array depending on which writer stored them.
const parseMarkers = (raw: unknown): Marker[] => {
  const value = typeof raw === "string" ? (JSON.parse(raw) as unknown) : raw
  return Array.isArray(value)
    ? value.filter(isMarker).map((marker) => ({ ...marker, messageID: SessionMessage.ID.make(marker.messageID) }))
    : []
}

export const SessionHandler = HttpApiBuilder.group(Api, "server.session", (handlers) =>
  Effect.gen(function* () {
    const session = yield* SessionV2.Service
    const transfer = yield* SessionTransfer.Service
    const database = yield* Database.Service

    return handlers
      .handle(
        "session.list",
        Effect.fn(function* (ctx) {
          const query =
            ctx.query.cursor !== undefined
              ? yield* SessionsCursor.parse(ctx.query.cursor).pipe(
                  Effect.mapError(() => new InvalidCursorError({ message: "Invalid cursor" })),
                )
              : ctx.query
          const sessions = yield* session.list({
            ...query,
            workspaceID: query.workspace,
            limit: ctx.query.limit ?? DefaultSessionsLimit,
          })
          const first = sessions[0]
          const last = sessions.at(-1)
          return {
            data: sessions,
            cursor: {
              previous: first
                ? SessionsCursor.make({
                    ...query,
                    anchor: {
                      id: first.id,
                      time: DateTime.toEpochMillis(first.time.created),
                      direction: "previous",
                    },
                  })
                : undefined,
              next: last
                ? SessionsCursor.make({
                    ...query,
                    anchor: {
                      id: last.id,
                      time: DateTime.toEpochMillis(last.time.created),
                      direction: "next",
                    },
                  })
                : undefined,
            },
          }
        }),
      )
      .handle(
        "session.create",
        Effect.fn(function* (ctx) {
          return {
            data: yield* session.create({
              id: ctx.payload.id,
              parentID: ctx.payload.parentID,
              title: ctx.payload.title,
              agent: ctx.payload.agent,
              model: ctx.payload.model,
              metadata: ctx.payload.metadata,
              permissions: ctx.payload.permissions,
              location: ctx.payload.location ?? { directory: AbsolutePath.make(process.cwd()) },
            }),
          }
        }),
      )
      .handle(
        "session.remove",
        Effect.fn(function* (ctx) {
          yield* session.remove(ctx.params.sessionID).pipe(
            Effect.catchTag("Session.NotFoundError", (error) =>
              Effect.fail(
                new SessionNotFoundError({
                  sessionID: error.sessionID,
                  message: `Session not found: ${error.sessionID}`,
                }),
              ),
            ),
          )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "session.import",
        Effect.fn(function* (ctx) {
          return {
            data: yield* transfer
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
              ),
          }
        }),
      )
      .handle(
        "session.export",
        Effect.fn(function* (ctx) {
          return {
            data: yield* transfer.export({ sessionID: ctx.params.sessionID, sanitize: ctx.query.sanitize }).pipe(
              Effect.catchTag("Session.NotFoundError", (error) =>
                Effect.fail(
                  new SessionNotFoundError({
                    sessionID: error.sessionID,
                    message: `Session not found: ${error.sessionID}`,
                  }),
                ),
              ),
              Effect.catchTag("Session.MessageDecodeError", (error) => {
                const ref = `err_${crypto.randomUUID().slice(0, 8)}`
                return Effect.logError("failed to decode session message").pipe(
                  Effect.annotateLogs({ ref, sessionID: error.sessionID, messageID: error.messageID }),
                  Effect.andThen(
                    Effect.fail(
                      new UnknownError({ message: "Unexpected server error. Check server logs for details.", ref }),
                    ),
                  ),
                )
              }),
            ),
          }
        }),
      )
      .handle(
        "session.active",
        Effect.fn(function* () {
          return {
            data: Object.fromEntries(
              Array.from(yield* session.active, (sessionID) => [sessionID, { type: "running" as const }]),
            ),
          }
        }),
      )
      .handle(
        "session.get",
        Effect.fn(function* (ctx) {
          return {
            data: yield* session.get(ctx.params.sessionID).pipe(
              Effect.catchTag(
                "Session.NotFoundError",
                (error) =>
                  new SessionNotFoundError({
                    sessionID: error.sessionID,
                    message: `Session not found: ${error.sessionID}`,
                  }),
              ),
            ),
          }
        }),
      )
      .handle(
        "session.inbox.list",
        Effect.fn(function* (ctx) {
          const sessionID = ctx.params.sessionID
          const pending = yield* SessionInput.pending(database.db, sessionID)
          const request = yield* HttpServerRequest.HttpServerRequest
          const refs = wantsMediaRefs(request)
          return {
            data: yield* Effect.forEach(
              pending,
              (item) =>
                Effect.gen(function* () {
                  if (item.type !== "user") return item
                  const payload = refs ? yield* SessionMedia.rewritePrompt(database.db, item.payload) : item.payload
                  return { ...item, payload }
                }),
              { concurrency: 1 },
            ),
          }
        }),
      )
      .handle(
        "session.switchAgent",
        Effect.fn(function* (ctx) {
          yield* session.switchAgent({ sessionID: ctx.params.sessionID, agent: ctx.payload.agent }).pipe(
            Effect.catchTag("Session.NotFoundError", (error) =>
              Effect.fail(
                new SessionNotFoundError({
                  sessionID: error.sessionID,
                  message: `Session not found: ${error.sessionID}`,
                }),
              ),
            ),
          )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "session.switchModel",
        Effect.fn(function* (ctx) {
          yield* session.switchModel({ sessionID: ctx.params.sessionID, model: ctx.payload.model }).pipe(
            Effect.catchTag("Session.NotFoundError", (error) =>
              Effect.fail(
                new SessionNotFoundError({
                  sessionID: error.sessionID,
                  message: `Session not found: ${error.sessionID}`,
                }),
              ),
            ),
          )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "session.prompt",
        Effect.fn(function* (ctx) {
          if (ctx.payload.prompt === undefined && ctx.payload.text === undefined)
            return yield* new InvalidRequestError({ message: "prompt or text is required" })
          const prompt =
            ctx.payload.prompt ?? {
              text: ctx.payload.text ?? "",
              ...(ctx.payload.files === undefined ? {} : { files: ctx.payload.files }),
              ...(ctx.payload.agents === undefined ? {} : { agents: ctx.payload.agents }),
              ...(ctx.payload.skills === undefined ? {} : { skills: ctx.payload.skills }),
            }
          return {
            data: yield* session
              .prompt({
                sessionID: ctx.params.sessionID,
                id: ctx.payload.id,
                prompt,
                metadata: ctx.payload.metadata,
                delivery: ctx.payload.delivery,
                resume: ctx.payload.resume,
              })
              .pipe(
                Effect.catchTag("Session.NotFoundError", (error) =>
                  Effect.fail(
                    new SessionNotFoundError({
                      sessionID: error.sessionID,
                      message: `Session not found: ${error.sessionID}`,
                    }),
                  ),
                ),
                Effect.catchTag("Session.PromptConflictError", (error) =>
                  Effect.fail(
                    new ConflictError({
                      message: `Prompt message ID conflicts with an existing durable record: ${error.messageID}`,
                      resource: error.messageID,
                    }),
                  ),
                ),
              ),
          }
        }),
      )
      .handle(
        "session.command",
        Effect.fn(function* (ctx) {
          const command = yield* CommandV2.Service.use((commands) => commands.get(ctx.payload.name))
          if (!command)
            return yield* new InvalidRequestError({
              message: `Command not found: "${ctx.payload.name}"`,
              field: "name",
            })
          const location = yield* Location.Service
          const text = yield* CommandV2.expand({
            template: command.template,
            text: ctx.payload.text,
            run: (shellCommand) => runShell(shellCommand, location.directory),
          })
          const notFound = (error: { sessionID: string }) =>
            Effect.fail(
              new SessionNotFoundError({
                sessionID: error.sessionID,
                message: `Session not found: ${error.sessionID}`,
              }),
            )
          // A subtask command runs in a child Session and steers this one with its reply, like the
          // task tool's background mode: the HTTP call returns before the child finishes.
          if (command.subtask === true) {
            const parentID = ctx.params.sessionID
            const child = yield* session.create({
              parentID,
              title: command.name,
              location: Location.Ref.make({ directory: location.directory, workspaceID: location.workspaceID }),
              agent: command.agent ? AgentV2.ID.make(command.agent) : undefined,
              model: command.model,
            })
            const result = (state: "completed" | "error", output: string) =>
              `<task id="${child.id}" state="${state}">\n<summary>Command /${command.name} ${state}</summary>\n<${
                state === "completed" ? "task_result" : "task_error"
              }>\n${output}\n</${state === "completed" ? "task_result" : "task_error"}>\n</task>`
            yield* Effect.gen(function* () {
              yield* session.prompt({
                sessionID: child.id,
                prompt: {
                  text,
                  files: ctx.payload.files,
                  agents: ctx.payload.agents,
                  skills: ctx.payload.skills,
                },
                delivery: "steer",
                resume: false,
              })
              yield* session.resume(child.id)
              const messages = yield* session.messages({ sessionID: child.id, order: "desc", limit: 20 })
              const reply = messages.find(
                (message) => message.type === "assistant" && message.time.completed !== undefined,
              )
              const output =
                reply && reply.type === "assistant"
                  ? reply.content
                      .filter((part) => part.type === "text")
                      .map((part) => part.text)
                      .join("\n")
                  : ""
              yield* session.prompt({
                sessionID: parentID,
                prompt: { text: result("completed", output) },
                delivery: "steer",
              })
            }).pipe(
              Effect.matchCauseEffect({
                onSuccess: () => Effect.void,
                onFailure: (cause) =>
                  Cause.hasInterruptsOnly(cause)
                    ? Effect.void
                    : session
                        .prompt({
                          sessionID: parentID,
                          prompt: { text: result("error", String(Cause.squash(cause))) },
                          delivery: "steer",
                        })
                        .pipe(Effect.ignore),
              }),
              Effect.ignore,
              Effect.forkDetach,
            )
            return HttpApiSchema.NoContent.make()
          }
          if (command.agent)
            yield* session
              .switchAgent({ sessionID: ctx.params.sessionID, agent: command.agent })
              .pipe(Effect.catchTag("Session.NotFoundError", notFound))
          if (command.model)
            yield* session
              .switchModel({ sessionID: ctx.params.sessionID, model: command.model })
              .pipe(Effect.catchTag("Session.NotFoundError", notFound))
          yield* session
            .prompt({
              sessionID: ctx.params.sessionID,
              prompt: {
                text,
                files: ctx.payload.files,
                agents: ctx.payload.agents,
                skills: ctx.payload.skills,
              },
              delivery: ctx.payload.delivery,
            })
            .pipe(
              Effect.catchTag("Session.NotFoundError", notFound),
              Effect.catchTag("Session.PromptConflictError", (error) =>
                Effect.fail(
                  new InvalidRequestError({
                    message: `Prompt message ID conflicts with an existing durable record: ${error.messageID}`,
                  }),
                ),
              ),
            )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "session.shell",
        Effect.fn(function* (ctx) {
          yield* session
            .shell({
              id: ctx.payload.id,
              sessionID: ctx.params.sessionID,
              command: ctx.payload.command,
              resume: ctx.payload.resume,
            })
            .pipe(
              Effect.catchTag("Session.NotFoundError", (error) =>
                Effect.fail(
                  new SessionNotFoundError({
                    sessionID: error.sessionID,
                    message: `Session not found: ${error.sessionID}`,
                  }),
                ),
              ),
              Effect.catchTag("Session.OperationUnavailableError", (error) =>
                Effect.fail(
                  new ServiceUnavailableError({
                    message: `Session ${error.operation} is not available yet`,
                    service: `session.${error.operation}`,
                  }),
                ),
              ),
            )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "session.compact",
        Effect.fn(function* (ctx) {
          const sessionID = ctx.params.sessionID
          yield* session.get(sessionID).pipe(
            Effect.catchTag("Session.NotFoundError", (error) =>
              Effect.fail(
                new SessionNotFoundError({
                  sessionID: error.sessionID,
                  message: `Session not found: ${error.sessionID}`,
                }),
              ),
            ),
          )
          yield* SessionRunner.Service.use((runner) => runner.compact(sessionID)).pipe(
            Effect.mapError(
              () =>
                new ServiceUnavailableError({
                  message: "Compaction is not available for this session",
                  service: "session.compact",
                }),
            ),
          )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "session.wait",
        Effect.fn(function* (ctx) {
          yield* session.wait(ctx.params.sessionID).pipe(
            Effect.catchTag("Session.NotFoundError", (error) =>
              Effect.fail(
                new SessionNotFoundError({
                  sessionID: error.sessionID,
                  message: `Session not found: ${error.sessionID}`,
                }),
              ),
            ),
            Effect.catchTag("Session.OperationUnavailableError", (error) =>
              Effect.fail(
                new ServiceUnavailableError({
                  message: `Session ${error.operation} is not available yet`,
                  service: `session.${error.operation}`,
                }),
              ),
            ),
          )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "session.revert.stage",
        Effect.fn(function* (ctx) {
          return {
            data: yield* session.revert.stage({ ...ctx.params, ...ctx.payload }).pipe(
              Effect.catchTag(
                "Session.NotFoundError",
                (error) =>
                  new SessionNotFoundError({
                    sessionID: error.sessionID,
                    message: `Session not found: ${error.sessionID}`,
                  }),
              ),
              Effect.catchTag(
                "Session.MessageNotFoundError",
                (error) =>
                  new MessageNotFoundError({
                    sessionID: error.sessionID,
                    messageID: error.messageID,
                    message: `Message not found: ${error.messageID}`,
                  }),
              ),
              Effect.catchTag("Snapshot.Error", (error) => {
                const ref = `err_${crypto.randomUUID().slice(0, 8)}`
                return Effect.logError("failed to stage session revert", { cause: error }).pipe(
                  Effect.andThen(
                    Effect.fail(
                      new UnknownError({
                        message: "Unexpected server error. Check server logs for details.",
                        ref,
                      }),
                    ),
                  ),
                )
              }),
            ),
          }
        }),
      )
      .handle(
        "session.revert.delete",
        Effect.fn(function* (ctx) {
          yield* session.revert.clear(ctx.params.sessionID).pipe(
            Effect.catchTag("Session.NotFoundError", (error) =>
              Effect.fail(
                new SessionNotFoundError({
                  sessionID: error.sessionID,
                  message: `Session not found: ${error.sessionID}`,
                }),
              ),
            ),
            Effect.catchTag("Snapshot.Error", (error) => {
              const ref = `err_${crypto.randomUUID().slice(0, 8)}`
              return Effect.logError("failed to clear session revert", { cause: error }).pipe(
                Effect.andThen(
                  Effect.fail(
                    new UnknownError({
                      message: "Unexpected server error. Check server logs for details.",
                      ref,
                    }),
                  ),
                ),
              )
            }),
          )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "session.revert.clear",
        Effect.fn(function* (ctx) {
          yield* session.revert.clear(ctx.params.sessionID).pipe(
            Effect.catchTag(
              "Session.NotFoundError",
              (error) =>
                new SessionNotFoundError({
                  sessionID: error.sessionID,
                  message: `Session not found: ${error.sessionID}`,
                }),
            ),
            Effect.catchTag("Snapshot.Error", (error) => {
              const ref = `err_${crypto.randomUUID().slice(0, 8)}`
              return Effect.logError("failed to clear session revert", { cause: error }).pipe(
                Effect.andThen(
                  Effect.fail(
                    new UnknownError({
                      message: "Unexpected server error. Check server logs for details.",
                      ref,
                    }),
                  ),
                ),
              )
            }),
          )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "session.revert.commit",
        Effect.fn(function* (ctx) {
          yield* session.revert.commit(ctx.params.sessionID).pipe(
            Effect.catchTag(
              "Session.NotFoundError",
              (error) =>
                new SessionNotFoundError({
                  sessionID: error.sessionID,
                  message: `Session not found: ${error.sessionID}`,
                }),
            ),
          )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "session.checkpointList",
        Effect.fn(function* (ctx) {
          const database = yield* Database.Service
          const row = yield* database.db
            .select({ metadata: SessionTable.metadata })
            .from(SessionTable)
            .where(eq(SessionTable.id, ctx.params.sessionID))
            .get()
            .pipe(Effect.orDie)
          if (!row) {
            return yield* Effect.fail(
              new SessionNotFoundError({ sessionID: ctx.params.sessionID, message: `Session not found: ${ctx.params.sessionID}` }),
            )
          }
          return { data: parseMarkers(row.metadata?.["checkpoints"]) }
        }),
      )
      .handle(
        "session.checkpointRestore",
        Effect.fn(function* (ctx) {
          const database = yield* Database.Service
          const row = yield* database.db
            .select({ metadata: SessionTable.metadata })
            .from(SessionTable)
            .where(eq(SessionTable.id, ctx.params.sessionID))
            .get()
            .pipe(Effect.orDie)
          const marker = parseMarkers(row?.metadata?.["checkpoints"]).find((item) => item.id === ctx.params.markerID)
          if (!marker) {
            const ref = `err_${crypto.randomUUID().slice(0, 8)}`
            return yield* Effect.fail(
              new UnknownError({ message: `Checkpoint not found: ${ctx.params.markerID}`, ref }),
            )
          }
          if (ctx.payload.confirmed !== true) {
            const ref = `err_${crypto.randomUUID().slice(0, 8)}`
            return yield* Effect.fail(
              new UnknownError({ message: "Restore requires confirmed: true", ref }),
            )
          }
          yield* session.revert
            .stage({
              sessionID: ctx.params.sessionID,
              messageID: marker.messageID,
              files: true,
            })
            .pipe(
              Effect.catchTag(
                "Session.NotFoundError",
                (error) =>
                  Effect.fail(new SessionNotFoundError({ sessionID: error.sessionID, message: `Session not found: ${error.sessionID}` })),
              ),
              Effect.catch((cause) => {
                const ref = `err_${crypto.randomUUID().slice(0, 8)}`
                return Effect.logError("failed to restore session checkpoint", { cause }).pipe(
                  Effect.andThen(
                    Effect.fail(new UnknownError({ message: "Unexpected server error. Check server logs for details.", ref })),
                  ),
                )
              }),
            )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "session.context",
        Effect.fn(function* (ctx) {
          return {
            data: yield* session.context(ctx.params.sessionID).pipe(
              Effect.catchTag("Session.NotFoundError", (error) =>
                Effect.fail(
                  new SessionNotFoundError({
                    sessionID: error.sessionID,
                    message: `Session not found: ${error.sessionID}`,
                  }),
                ),
              ),
              Effect.catchTag("Session.MessageDecodeError", (error) => {
                const ref = `err_${crypto.randomUUID().slice(0, 8)}`
                return Effect.logError("failed to decode session message").pipe(
                  Effect.annotateLogs({ ref, sessionID: error.sessionID, messageID: error.messageID }),
                  Effect.andThen(
                    Effect.fail(
                      new UnknownError({ message: "Unexpected server error. Check server logs for details.", ref }),
                    ),
                  ),
                )
              }),
            ),
          }
        }),
      )
      .handle(
        "session.history",
        Effect.fn(function* (ctx) {
          return yield* session
            .history({
              sessionID: ctx.params.sessionID,
              after: ctx.query.after,
              limit: ctx.query.limit ?? DefaultSessionHistoryLimit,
            })
            .pipe(
              Effect.map((page) => ({
                data: page.events,
                hasMore: page.hasMore,
              })),
              Effect.catchTag(
                "Session.NotFoundError",
                (error) =>
                  new SessionNotFoundError({
                    sessionID: error.sessionID,
                    message: `Session not found: ${error.sessionID}`,
                  }),
              ),
            )
        }),
      )
      .handle(
        "session.events",
        Effect.fn((ctx) =>
          Effect.succeed(
            session.events({ sessionID: ctx.params.sessionID, after: ctx.query.after }).pipe(Stream.orDie),
          ),
        ),
      )
      .handle(
        "session.log",
        Effect.fn((ctx) =>
          sessionLog({
            sessionID: ctx.params.sessionID,
            after: ctx.query.after,
            follow: ctx.query.follow,
          }),
        ),
      )
      .handle(
        "session.background",
        Effect.fn(function* (ctx) {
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
          const background = yield* BackgroundJob.Service
          const jobs = yield* background.list()
          yield* Effect.forEach(
            jobs.filter(
              (job) =>
                job.type === "task" &&
                job.status === "running" &&
                job.metadata?.parentSessionId === ctx.params.sessionID &&
                job.metadata.background !== true,
            ),
            (job) => background.promote(job.id),
            { concurrency: "unbounded", discard: true },
          )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "session.environment",
        Effect.fn(function* (ctx) {
          const current = yield* session.get(ctx.params.sessionID).pipe(
            Effect.catchTag("Session.NotFoundError", (error) =>
              Effect.fail(
                new SessionNotFoundError({
                  sessionID: error.sessionID,
                  message: `Session not found: ${error.sessionID}`,
                }),
              ),
            ),
          )
          let sealed: { iv: string; tag: string; ciphertext: string }
          try {
            sealed = SessionEnvironment.encode(ctx.payload.variables)
          } catch (error) {
            return yield* new InvalidRequestError({
              message: error instanceof Error ? error.message : "Invalid session environment",
              field: "variables",
            })
          }
          yield* session
            .update({
              sessionID: ctx.params.sessionID,
              metadata: { ...(current.metadata ?? {}), [SessionEnvironment.METADATA_KEY]: sealed },
            })
            .pipe(
              Effect.catchTag("Session.NotFoundError", (error) =>
                Effect.fail(
                  new SessionNotFoundError({
                    sessionID: error.sessionID,
                    message: `Session not found: ${error.sessionID}`,
                  }),
                ),
              ),
            )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "session.interrupt",
        Effect.fn(function* (ctx) {
          yield* session.interrupt(ctx.params.sessionID)
          if (ctx.query.resume === true) yield* session.resume(ctx.params.sessionID).pipe(Effect.ignore)
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "session.message",
        Effect.fn(function* (ctx) {
          const message = yield* session.message(ctx.params)
          if (message) {
            const request = yield* HttpServerRequest.HttpServerRequest
            return {
              data: wantsMediaRefs(request) ? yield* SessionMedia.rewriteMessage(database.db, message) : message,
            }
          }
          return yield* new MessageNotFoundError({
            sessionID: ctx.params.sessionID,
            messageID: ctx.params.messageID,
            message: `Message not found: ${ctx.params.messageID}`,
          })
        }),
      )
      .handle(
        "session.update",
        Effect.fn(function* (ctx) {
          yield* session
            .update({
              sessionID: ctx.params.sessionID,
              title: ctx.payload.title,
              metadata: ctx.payload.metadata,
              permissions: ctx.payload.permissions,
              archived: ctx.payload.archived ?? (ctx.payload.time?.archived === undefined ? undefined : true),
              archivedAt: ctx.payload.time?.archived,
            })
            .pipe(
            Effect.catchTag("Session.NotFoundError", (error) =>
              Effect.fail(
                new SessionNotFoundError({
                  sessionID: error.sessionID,
                  message: `Session not found: ${error.sessionID}`,
                }),
              ),
            ),
          )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "session.move",
        Effect.fn(function* (ctx) {
          yield* session.move({ sessionID: ctx.params.sessionID, ...ctx.payload }).pipe(
            Effect.catchTag("Session.NotFoundError", (error) =>
              Effect.fail(
                new SessionNotFoundError({
                  sessionID: error.sessionID,
                  message: `Session not found: ${error.sessionID}`,
                }),
              ),
            ),
            Effect.catchTag("Session.DestinationNotFoundError", (error) =>
              Effect.fail(new InvalidRequestError({ message: `Directory does not exist: ${error.directory}` })),
            ),
            Effect.catchTag("Session.DestinationNotDirectoryError", (error) =>
              Effect.fail(new InvalidRequestError({ message: `Not a directory: ${error.directory}` })),
            ),
          )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "session.fork",
        Effect.fn(function* (ctx) {
          return {
            data: yield* session.fork({ sessionID: ctx.params.sessionID, before: ctx.payload.before }).pipe(
              Effect.catchTag("Session.NotFoundError", (error) =>
                Effect.fail(
                  new SessionNotFoundError({
                    sessionID: error.sessionID,
                    message: `Session not found: ${error.sessionID}`,
                  }),
                ),
              ),
              Effect.catchTag(
                "Session.MessageNotFoundError",
                (error) =>
                  new MessageNotFoundError({
                    sessionID: error.sessionID,
                    messageID: error.messageID,
                    message: `Message not found: ${error.messageID}`,
                  }),
              ),
              Effect.catchTag(
                "Session.ForkEmptyError",
                (error) => new InvalidRequestError({ message: error.message, kind: "empty_session" }),
              ),
            ),
          }
        }),
      )
      .handle(
        "session.diff",
        Effect.fn(function* (ctx) {
          return {
            data: yield* session.diff({ sessionID: ctx.params.sessionID, ...ctx.query }).pipe(
              Effect.catchTag("Session.NotFoundError", (error) =>
                Effect.fail(
                  new SessionNotFoundError({
                    sessionID: error.sessionID,
                    message: `Session not found: ${error.sessionID}`,
                  }),
                ),
              ),
              Effect.catchTag(
                "Session.MessageNotFoundError",
                (error) =>
                  new MessageNotFoundError({
                    sessionID: error.sessionID,
                    messageID: error.messageID,
                    message: `Message not found: ${error.messageID}`,
                  }),
              ),
              Effect.catchTag(
                "Session.TurnRangeError",
                (error) => new InvalidRequestError({ message: error.message, field: error.field }),
              ),
              Effect.catchTag("Snapshot.Error", (error) => {
                const ref = `err_${crypto.randomUUID().slice(0, 8)}`
                return Effect.logError("failed to diff session turn", { cause: error }).pipe(
                  Effect.andThen(
                    Effect.fail(
                      new UnknownError({ message: "Unexpected server error. Check server logs for details.", ref }),
                    ),
                  ),
                )
              }),
            ),
          }
        }),
      )
      .handle(
        "session.view",
        Effect.fn(function* (ctx) {
          yield* session
            .view({ sessionID: ctx.params.sessionID, idle: DateTime.toEpochMillis(ctx.payload.idle) })
            .pipe(
              Effect.catchTag("Session.NotFoundError", (error) =>
                Effect.fail(
                  new SessionNotFoundError({
                    sessionID: error.sessionID,
                    message: `Session not found: ${error.sessionID}`,
                  }),
                ),
              ),
            )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "session.generate",
        Effect.fn(function* (ctx) {
          const result = yield* session.generate({ sessionID: ctx.params.sessionID, prompt: ctx.payload.prompt }).pipe(
            Effect.catchTag("Session.NotFoundError", (error) =>
              Effect.fail(
                new SessionNotFoundError({
                  sessionID: error.sessionID,
                  message: `Session not found: ${error.sessionID}`,
                }),
              ),
            ),
            Effect.catchTag(
              "Session.GenerateError",
              (error) => new ServiceUnavailableError({ message: error.message, service: "session generation" }),
            ),
          )
          return { data: result }
        }),
      )
      .handle(
        "session.synthetic",
        Effect.fn(function* (ctx) {
          const data = yield* session
            .synthetic({
              sessionID: ctx.params.sessionID,
              id: ctx.payload.id,
              text: ctx.payload.text,
              description: ctx.payload.description,
              metadata: ctx.payload.metadata,
              delivery: ctx.payload.delivery,
              resume: ctx.payload.resume,
            })
            .pipe(
              Effect.catchTag("Session.NotFoundError", (error) =>
                Effect.fail(
                  new SessionNotFoundError({
                    sessionID: error.sessionID,
                    message: `Session not found: ${error.sessionID}`,
                  }),
                ),
              ),
              Effect.catchTag(
                "Session.SyntheticConflictError",
                (error) =>
                  new ConflictError({
                    message: `Synthetic input ID conflicts with an existing durable record: ${error.inputID}`,
                    resource: error.inputID,
                  }),
              ),
            )
          return { data }
        }),
      )
      .handle(
        "session.inbox.cancel",
        Effect.fn(function* (ctx) {
          yield* session
            .cancelInbox({ sessionID: ctx.params.sessionID, inboxID: ctx.params.inboxID })
            .pipe(
              Effect.catchTag("Session.NotFoundError", (error) =>
                Effect.fail(
                  new SessionNotFoundError({
                    sessionID: error.sessionID,
                    message: `Session not found: ${error.sessionID}`,
                  }),
                ),
              ),
              Effect.catchTag("Session.InboxConflictError", () => Effect.void),
            )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "session.inbox.update",
        Effect.fn(function* (ctx) {
          yield* session
            .updateInbox({
              sessionID: ctx.params.sessionID,
              inboxID: ctx.params.inboxID,
              delivery: ctx.payload.delivery,
            })
            .pipe(
              Effect.catchTag("Session.NotFoundError", (error) =>
                Effect.fail(
                  new SessionNotFoundError({
                    sessionID: error.sessionID,
                    message: `Session not found: ${error.sessionID}`,
                  }),
                ),
              ),
              Effect.catchTag(
                "Session.InboxConflictError",
                (error) =>
                  new ConflictError({
                    resource: error.inboxID,
                    message: `Pending input cannot change to ${ctx.payload.delivery}: ${error.inboxID}`,
                  }),
              ),
            )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "session.form.list",
        Effect.fn(function* (ctx) {
          const form = yield* Form.Service
          return { data: yield* form.list({ sessionID: ctx.params.sessionID }) }
        }),
      )
      .handle(
        "session.form.create",
        Effect.fn(function* (ctx) {
          const form = yield* Form.Service
          const created = yield* form
            .create({
              id: ctx.payload.id,
              sessionID: ctx.params.sessionID,
              title: ctx.payload.title,
              metadata: ctx.payload.metadata,
              fields: ctx.payload.fields,
            })
            .pipe(
              Effect.catchTags({
                "Form.AlreadyExistsError": (error) =>
                  new ConflictError({ resource: error.id, message: error.message }),
                "Form.InvalidFormError": (error) =>
                  new InvalidRequestError({ message: error.message, field: "fields" }),
              }),
            )
          return { data: created }
        }),
      )
      .handle(
        "session.form.get",
        Effect.fn(function* (ctx) {
          const form = yield* Form.Service
          const info = yield* form.get(ctx.params.formID).pipe(
            Effect.catchTag("Form.NotFoundError", () =>
              Effect.fail(new FormNotFoundError({ id: ctx.params.formID, message: `Form not found: ${ctx.params.formID}` })),
            ),
          )
          if (info.sessionID !== ctx.params.sessionID)
            return yield* new FormNotFoundError({
              id: ctx.params.formID,
              message: `Form not found: ${ctx.params.formID}`,
            })
          const state = yield* form.state(ctx.params.formID).pipe(
            Effect.catchTag("Form.NotFoundError", () =>
              Effect.fail(new FormNotFoundError({ id: ctx.params.formID, message: `Form not found: ${ctx.params.formID}` })),
            ),
          )
          return { data: { ...info, state } }
        }),
      )
      .handle(
        "session.form.reply",
        Effect.fn(function* (ctx) {
          const form = yield* Form.Service
          const info = yield* form.get(ctx.params.formID).pipe(
            Effect.catchTag("Form.NotFoundError", () =>
              Effect.fail(new FormNotFoundError({ id: ctx.params.formID, message: `Form not found: ${ctx.params.formID}` })),
            ),
          )
          if (info.sessionID !== ctx.params.sessionID)
            return yield* new FormNotFoundError({
              id: ctx.params.formID,
              message: `Form not found: ${ctx.params.formID}`,
            })
          yield* form.reply({ id: ctx.params.formID, answer: ctx.payload.answer }).pipe(
            Effect.catchTags({
              "Form.AlreadySettledError": (error) =>
                new FormAlreadySettledError({ id: error.id, message: error.message }),
              "Form.InvalidAnswerError": (error) =>
                new FormInvalidAnswerError({ id: error.id, message: error.message }),
              "Form.NotFoundError": () =>
                new FormNotFoundError({ id: ctx.params.formID, message: `Form not found: ${ctx.params.formID}` }),
            }),
          )
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle(
        "session.form.cancel",
        Effect.fn(function* (ctx) {
          const form = yield* Form.Service
          const info = yield* form.get(ctx.params.formID).pipe(
            Effect.catchTag("Form.NotFoundError", () =>
              Effect.fail(new FormNotFoundError({ id: ctx.params.formID, message: `Form not found: ${ctx.params.formID}` })),
            ),
          )
          if (info.sessionID !== ctx.params.sessionID)
            return yield* new FormNotFoundError({
              id: ctx.params.formID,
              message: `Form not found: ${ctx.params.formID}`,
            })
          yield* form.cancel(ctx.params.formID, { message: ctx.query.message }).pipe(
            Effect.catchTags({
              "Form.AlreadySettledError": (error) =>
                new FormAlreadySettledError({ id: error.id, message: error.message }),
              "Form.NotFoundError": () =>
                new FormNotFoundError({ id: ctx.params.formID, message: `Form not found: ${ctx.params.formID}` }),
            }),
          )
          return HttpApiSchema.NoContent.make()
        }),
      )
  }),
)

// Command templates use `!`cmd`` blocks; the legacy engine runs them through the preferred shell and
// substitutes stdout, so a failure surfaces as text the agent can report instead of an error.
const runShell = (command: string, cwd: string) => Shell.runCommand(command, cwd)
