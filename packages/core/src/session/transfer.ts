export * as SessionTransfer from "./transfer"

import { Context, DateTime, Effect, Layer, Schema } from "effect"
import { eq, sql } from "drizzle-orm"
import { Data } from "@coderrupee/schema/session-transfer"
export { Data } from "@coderrupee/schema/session-transfer"
import { ToolContent } from "@coderrupee/schema/llm"
import { FileAttachment } from "@coderrupee/schema/prompt"
import { Database } from "../database/database"
import { EventV2 } from "../event"
import { EventSequenceTable } from "../event/sql"
import { InstallationVersion } from "../installation/version"
import { makeGlobalNode } from "../effect/app-node"
import { Location } from "../location"
import { ProjectV2 } from "../project"
import { ProjectTable } from "../project/sql"
import { AbsolutePath, RelativePath } from "../schema"
import { SessionV2 } from "../session"
import { Slug } from "../util/slug"
import { WorkspaceV2 } from "../workspace"
import { SessionV1 } from "../v1/session"
import { SessionMessage } from "./message"
import { SessionProjector } from "./projector"
import { SessionMessageTable, SessionTable } from "./sql"
import path from "path"

export interface Interface {
  readonly export: (input: {
    sessionID: SessionV2.ID
    sanitize?: boolean
  }) => Effect.Effect<Data, SessionV2.NotFoundError | SessionV2.MessageDecodeError>
  readonly import: (input: {
    data: Data
    location: Location.Ref
  }) => Effect.Effect<SessionV2.Info, ImportConflictError>
}

export class ImportConflictError extends Schema.TaggedErrorClass<ImportConflictError>()(
  "SessionTransfer.ImportConflictError",
  { sessionID: SessionV2.ID },
) {}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/SessionTransfer") {}

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const { db } = yield* Database.Service
    const events = yield* EventV2.Service
    const projects = yield* ProjectV2.Service
    const sessions = yield* SessionV2.Service
    const encodeMessage = Schema.encodeSync(SessionMessage.Message)

    const persistProject = (project: ProjectV2.Resolved) =>
      db
        .insert(ProjectTable)
        .values({ id: project.id, worktree: project.directory, vcs: project.vcs?.type, sandboxes: [] })
        .onConflictDoNothing()
        .run()
        .pipe(Effect.orDie)

    return Service.of({
      export: Effect.fn("SessionTransfer.export")(function* (input) {
        const data = {
          info: yield* sessions.get(input.sessionID),
          messages: yield* sessions.messages({ sessionID: input.sessionID, order: "asc" }),
        }
        return input.sanitize ? sanitize(data) : data
      }),
      import: Effect.fn("SessionTransfer.import")(function* (input) {
        const sessionID = input.data.info.id
        const recorded = yield* db
          .select({ id: SessionTable.id })
          .from(SessionTable)
          .where(eq(SessionTable.id, sessionID))
          .get()
          .pipe(Effect.orDie)
        if (recorded) return yield* new ImportConflictError({ sessionID })
        const project = yield* projects.resolve(input.location.directory)
        yield* persistProject(project)
        const info = SessionV1.SessionInfo.make({
          id: sessionID,
          slug: Slug.create(),
          version: InstallationVersion,
          projectID: project.id,
          directory: input.location.directory,
          path: path.relative(project.directory, input.location.directory).replaceAll("\\", "/"),
          workspaceID: input.location.workspaceID ? WorkspaceV2.ID.make(input.location.workspaceID) : undefined,
          parentID: input.data.info.parentID,
          title: input.data.info.title,
          agent: input.data.info.agent,
          model: input.data.info.model,
          cost: input.data.info.cost,
          tokens: input.data.info.tokens,
          time: {
            created: DateTime.toEpochMillis(input.data.info.time.created),
            updated: DateTime.toEpochMillis(input.data.info.time.updated),
            archived: input.data.info.time.archived
              ? DateTime.toEpochMillis(input.data.info.time.archived)
              : undefined,
          },
          revert: input.data.info.revert
            ? {
                // V1 storage revert: no files, V1 ID brands.
                messageID: SessionV1.MessageID.make(input.data.info.revert.messageID),
                partID:
                  input.data.info.revert.partID === undefined
                    ? undefined
                    : SessionV1.PartID.make(input.data.info.revert.partID),
                snapshot: input.data.info.revert.snapshot,
                diff: input.data.info.revert.diff,
              }
            : undefined,
        })
        const messages = input.data.messages.map((message, index) => {
          const encoded = encodeMessage(message)
          const { id: _, type, ...data } = encoded
          return {
            id: message.id,
            session_id: sessionID,
            type,
            seq: index + 1,
            time_created: DateTime.toEpochMillis(message.time.created),
            data,
          }
        })
        yield* events
          .publish(
            SessionV1.Event.Created,
            { sessionID, info },
            {
              location: input.location,
              commit: (seq) =>
                Effect.gen(function* () {
                  if (messages.length > 0) {
                    yield* db.insert(SessionMessageTable).values(messages).run().pipe(Effect.orDie)
                    // Reserve the aggregate sequence for imported messages; the
                    // durable upsert never downgrades (max(seq, excluded.seq)).
                    yield* db
                      .insert(EventSequenceTable)
                      .values({ aggregate_id: sessionID, seq: seq + messages.length })
                      .onConflictDoUpdate({
                        target: EventSequenceTable.aggregate_id,
                        set: { seq: sql`max(seq, excluded.seq)` },
                      })
                      .run()
                      .pipe(Effect.orDie)
                  }
                }),
            },
          )
          .pipe(
            Effect.catchDefect((defect) =>
              defect instanceof SessionProjector.SessionAlreadyProjected
                ? Effect.fail(new ImportConflictError({ sessionID }))
                : Effect.die(defect),
            ),
          )
        return yield* sessions.get(sessionID).pipe(Effect.orDie)
      }),
    })
  }),
)

export const node = makeGlobalNode({
  service: Service,
  layer: layer.pipe(Layer.orDie),
  deps: [Database.node, EventV2.node, ProjectV2.node, SessionV2.node],
})

function redact(kind: string, id: string, value: string) {
  return value.trim() ? `[redacted:${kind}:${id}]` : value
}

function metadata(kind: string, id: string, value: Readonly<Record<string, unknown>> | undefined) {
  if (!value) return value
  return Object.keys(value).length > 0 ? { redacted: `${kind}:${id}` } : value
}

function redactAttachment(
  kind: string,
  label: string,
  file: FileAttachment,
): FileAttachment {
  return {
    ...file,
    uri: redact(`${kind}-uri`, label, file.uri),
    name: file.name === undefined ? undefined : redact(`${kind}-name`, label, file.name),
    description: file.description === undefined ? undefined : redact(`${kind}-description`, label, file.description),
    source: file.source
      ? { start: file.source.start, end: file.source.end, text: redact(`${kind}-source`, label, file.source.text) }
      : undefined,
  }
}

function sanitize(data: Data): Data {
  return {
    info: {
      ...data.info,
      title: redact("session-title", data.info.id, data.info.title),
      location: {
        ...data.info.location,
        directory: AbsolutePath.make(redact("session-directory", data.info.id, data.info.location.directory)),
      },
      revert: data.info.revert
        ? {
            ...data.info.revert,
            diff:
              data.info.revert.diff === undefined
                ? undefined
                : redact("revert-diff", data.info.id, data.info.revert.diff),
            files: data.info.revert.files?.map((file, index) => ({
              ...file,
              path: RelativePath.make(redact("revert-file", String(index), file.path)),
              patch: redact("revert-patch", String(index), file.patch),
            })),
          }
        : undefined,
    },
    messages: data.messages.map(sanitizeMessage),
  }
}

function sanitizeMessage(message: SessionMessage.Message): SessionMessage.Message {
  const meta = metadata("message-metadata", message.id, message.metadata)
  if (message.type === "user")
    return {
      ...message,
      metadata: meta,
      text: redact("text", message.id, message.text),
      files: message.files?.map((file, index) => redactAttachment("file", String(index), file)),
      agents: message.agents?.map((agent, index) => ({
        ...agent,
        name: redact("agent-name", String(index), agent.name),
        source: agent.source
          ? {
              start: agent.source.start,
              end: agent.source.end,
              text: redact("agent-source", String(index), agent.source.text),
            }
          : undefined,
      })),
    }
  if (message.type === "synthetic")
    return { ...message, metadata: meta, text: redact("synthetic", message.id, message.text) }
  if (message.type === "system") return { ...message, metadata: meta, text: redact("system", message.id, message.text) }
  if (message.type === "shell")
    return {
      ...message,
      metadata: meta,
      command: redact("shell-command", message.id, message.command),
      output: redact("shell-output", message.id, message.output),
    }
  if (message.type === "assistant")
    return {
      ...message,
      metadata: meta,
      content: message.content.map((content) => {
        if (content.type === "text") return { ...content, text: redact("text", message.id, content.text) }
        if (content.type === "reasoning") return { ...content, text: redact("reasoning", message.id, content.text) }
        return { ...content, state: sanitizeToolState(message.id, content.state) }
      }),
    }
  if (message.type === "compaction")
    return {
      ...message,
      metadata: meta,
      summary: redact("compaction-summary", message.id, message.summary),
      recent: redact("compaction-recent", message.id, message.recent),
    }
  return { ...message, metadata: meta }
}

function sanitizeToolState(id: string, state: SessionMessage.ToolState): SessionMessage.ToolState {
  if (state.status === "pending") return { ...state, input: redact("tool-input", id, state.input) }
  if (state.status === "running")
    return {
      ...state,
      input: { redacted: `tool-input:${id}` },
      structured: { redacted: `tool-structured:${id}` },
      content: state.content.map((content) => sanitizeToolContent(id, content)),
    }
  if (state.status === "completed")
    return {
      status: "completed",
      input: { redacted: `tool-input:${id}` },
      structured: { redacted: `tool-structured:${id}` },
      attachments: state.attachments?.map((file, index) => redactAttachment("tool-attachment", String(index), file)),
      content: state.content.map((content) => sanitizeToolContent(id, content)),
      outputPaths: state.outputPaths?.map((path, index) => redact("tool-output-path", String(index), path)),
    }
  return {
    status: "error",
    input: { redacted: `tool-input:${id}` },
    structured: { redacted: `tool-structured:${id}` },
    content: state.content.map((content) => sanitizeToolContent(id, content)),
    error: state.error,
  }
}

function sanitizeToolContent(id: string, content: ToolContent): ToolContent {
  if (content.type === "text") return { ...content, text: redact("tool-output", id, content.text) }
  return {
    ...content,
    uri: redact("tool-file-uri", id, content.uri),
    name: content.name === undefined ? undefined : redact("tool-file-name", id, content.name),
  }
}
