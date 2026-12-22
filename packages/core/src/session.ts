export * as SessionV2 from "./session"
export * from "./session/schema"

import { DateTime, Effect, Layer, Schema, Context, Stream } from "effect"
import { ListAnchor, Session } from "@coderrupee/schema/session"
import { and, asc, desc, eq, gt, isNotNull, isNull, like, lt, lte, or, sql, type SQL } from "drizzle-orm"
import { LLM, LLMClient, Message, SystemPart } from "@coderrupee/llm"
import { EventSequenceTable } from "./event/sql"
import { ProjectV2 } from "./project"
import { WorkspaceV2 } from "./workspace"
import { ModelV2 } from "./model"
import { Location } from "./location"
import { SessionMessage } from "./session/message"
import { Prompt } from "./session/prompt"
import { PromptInput } from "@coderrupee/schema/prompt-input"
import { EventV2 } from "./event"
import { Database } from "./database/database"
import { SessionProjector } from "./session/projector"
import { SessionMessageTable, SessionTable } from "./session/sql"
import { SessionSchema } from "./session/schema"
import { AbsolutePath, PositiveInt, RelativePath } from "./schema"
import { AgentV2 } from "./agent"
import { ApplicationTools } from "./tool/application-tools"
import { TaskTool } from "./tool/task"
import { SessionV1 } from "./v1/session"
import { InstallationVersion } from "./installation/version"
import { Slug } from "./util/slug"
import { ProjectTable } from "./project/sql"
import path from "path"
import { fromRow } from "./session/info"
import { SessionRunner } from "./session/runner/index"
import { SessionStore } from "./session/store"
import { SessionExecution } from "./session/execution"
import { SessionEvent } from "./session/event"
import { Shell } from "./shell"
import { makeGlobalNode } from "./effect/app-node"
import { LocationServiceMap } from "./location-service-map"
import { MessageDecodeError } from "./session/error"
import { SessionInput } from "./session/input"
import { SessionMedia } from "./session/media"
import { SessionAsset } from "@coderrupee/schema/session-asset"
import { SessionExtraEvent } from "@coderrupee/schema/session-extra-event"
import { Snapshot } from "./snapshot"
import { SessionRevert } from "./session/revert"
import { Revert } from "@coderrupee/schema/revert"
import { FSUtil } from "./fs-util"
import { SessionDurable } from "@coderrupee/schema/durable-event-manifest"
import { SessionRunnerModel } from "./session/runner/model"
import { toLLMMessages } from "./session/runner/to-llm-message"
import { llmClient } from "./effect/app-node-platform"
import { SkillV2 } from "./skill"
import { SessionInbox } from "@coderrupee/schema/session-inbox"
import { SessionDiff, TurnRangeError } from "./session/diff"
import { FileDiff } from "@coderrupee/schema/file-diff"
import { Permission } from "@coderrupee/schema/permission"
import { Money } from "@coderrupee/schema/money"
import { Skill } from "@coderrupee/schema/skill"
import { Config } from "./config"
import { SubagentModels } from "./subagent-models"
import { ProviderV2 } from "./provider"

export const RevertState = Revert.State
export type RevertState = Revert.State

// get project -> project.locations
//
// get all sessions
//

// - by project
//   - by subpath
// - by workspace (home is special)

export { ListAnchor }

const ListInputBase = {
  workspaceID: WorkspaceV2.ID.pipe(Schema.optional),
  search: Schema.String.pipe(Schema.optional),
  parentID: Schema.Union([SessionSchema.ID, Schema.Null]).pipe(Schema.optional),
  archived: Schema.Boolean.pipe(Schema.optional),
  limit: PositiveInt.pipe(Schema.optional),
  order: Schema.Literals(["asc", "desc"]).pipe(Schema.optional),
  anchor: ListAnchor.pipe(Schema.optional),
}

const ListDirectoryInput = Schema.Struct({
  ...ListInputBase,
  directory: AbsolutePath,
})

const ListProjectInput = Schema.Struct({
  ...ListInputBase,
  project: ProjectV2.ID,
  subpath: RelativePath.pipe(Schema.optional),
})

const ListAllInput = Schema.Struct(ListInputBase)

export const ListInput = Schema.Union([ListDirectoryInput, ListProjectInput, ListAllInput])
export type ListInput = typeof ListInput.Type

type CreateInput = {
  id?: SessionSchema.ID
  /** The Session that started this one, for a subagent's child Session. */
  parentID?: SessionSchema.ID
  /** Display title; subagent Sessions carry the call's description. */
  title?: string
  agent?: AgentV2.ID
  model?: ModelV2.Ref
  metadata?: Session.Metadata
  permissions?: Permission.Ruleset
  location: Location.Ref
}

type CompactInput = {
  sessionID: SessionSchema.ID
  prompt?: Prompt
}

export class NotFoundError extends Schema.TaggedError<NotFoundError>()("Session.NotFoundError", {
  sessionID: SessionSchema.ID,
}) {}

export class OperationUnavailableError extends Schema.TaggedError<OperationUnavailableError>()(
  "Session.OperationUnavailableError",
  {
    operation: Schema.Literals(["move", "shell", "skill", "switchAgent", "compact", "wait"]),
  },
) {}

export { ContextSnapshotDecodeError, MessageDecodeError } from "./session/error"

export class PromptConflictError extends Schema.TaggedError<PromptConflictError>()("Session.PromptConflictError", {
  sessionID: SessionSchema.ID,
  messageID: SessionMessage.ID,
}) {}
export const MessageNotFoundError = SessionRevert.MessageNotFoundError
export type MessageNotFoundError = SessionRevert.MessageNotFoundError

export class ForkEmptyError extends Schema.TaggedError<ForkEmptyError>()("Session.ForkEmptyError", {
  sessionID: SessionSchema.ID,
}) {
  override get message() {
    return `Session has no messages to fork: ${this.sessionID}`
  }
}

export class SyntheticConflictError extends Schema.TaggedError<SyntheticConflictError>()(
  "Session.SyntheticConflictError",
  { sessionID: SessionSchema.ID, inputID: SessionMessage.ID },
) {}

export class InboxConflictError extends Schema.TaggedError<InboxConflictError>()("Session.InboxConflictError", {
  sessionID: SessionSchema.ID,
  inboxID: SessionMessage.ID,
}) {}

export class DestinationNotFoundError extends Schema.TaggedError<DestinationNotFoundError>()(
  "Session.DestinationNotFoundError",
  { directory: AbsolutePath },
) {}

export class DestinationNotDirectoryError extends Schema.TaggedError<DestinationNotDirectoryError>()(
  "Session.DestinationNotDirectoryError",
  { directory: AbsolutePath },
) {}

export class GenerateError extends Schema.TaggedError<GenerateError>()("Session.GenerateError", {
  message: Schema.String,
}) {}

export { TurnRangeError }

export type Error =
  | NotFoundError
  | MessageDecodeError
  | OperationUnavailableError
  | PromptConflictError
  | ForkEmptyError
  | SyntheticConflictError
  | InboxConflictError
  | DestinationNotFoundError
  | DestinationNotDirectoryError
  | MessageNotFoundError
  | TurnRangeError
  | Snapshot.Error
  | GenerateError

export interface Interface {
  readonly list: (input?: ListInput) => Effect.Effect<SessionSchema.Info[]>
  readonly create: (input: CreateInput) => Effect.Effect<SessionSchema.Info>
  readonly get: (sessionID: SessionSchema.ID) => Effect.Effect<SessionSchema.Info, NotFoundError>
  readonly messages: (input: {
    sessionID: SessionSchema.ID
    limit?: number
    order?: "asc" | "desc"
    cursor?: {
      id: SessionMessage.ID
      direction: "previous" | "next"
    }
  }) => Effect.Effect<SessionMessage.Message[], NotFoundError | MessageDecodeError>
  readonly message: (input: {
    sessionID: SessionSchema.ID
    messageID: SessionMessage.ID
  }) => Effect.Effect<SessionMessage.Message | undefined>
  readonly context: (
    sessionID: SessionSchema.ID,
  ) => Effect.Effect<SessionMessage.Message[], NotFoundError | MessageDecodeError>
  readonly events: (input: {
    sessionID: SessionSchema.ID
    after?: number
  }) => Stream.Stream<SessionEvent.DurableEvent, NotFoundError>
  readonly history: (input: {
    sessionID: SessionSchema.ID
    after?: number
    limit: number
  }) => Effect.Effect<{ events: ReadonlyArray<SessionEvent.DurableEvent>; hasMore: boolean }, NotFoundError>
  readonly switchAgent: (input: { sessionID: SessionSchema.ID; agent: string }) => Effect.Effect<void, NotFoundError>
  readonly switchModel: (input: {
    sessionID: SessionSchema.ID
    model: ModelV2.Ref
  }) => Effect.Effect<void, NotFoundError>
  readonly prompt: (input: {
    id?: SessionMessage.ID
    sessionID: SessionSchema.ID
    prompt: PromptInput.Prompt
    metadata?: Record<string, unknown>
    delivery?: SessionInput.Delivery
    resume?: boolean
  }) => Effect.Effect<SessionInput.Admitted, NotFoundError | PromptConflictError>
  readonly update: (input: {
    sessionID: SessionSchema.ID
    title?: string
    metadata?: Session.Metadata
    permissions?: Permission.Ruleset
    archived?: boolean
    archivedAt?: number
  }) => Effect.Effect<void, NotFoundError>
  readonly move: (input: {
    sessionID: SessionSchema.ID
    directory: AbsolutePath
    delivery?: SessionInput.Delivery
  }) => Effect.Effect<void, NotFoundError | DestinationNotFoundError | DestinationNotDirectoryError>
  readonly fork: (input: {
    sessionID: SessionSchema.ID
    before?: SessionMessage.ID
  }) => Effect.Effect<SessionSchema.Info, NotFoundError | MessageNotFoundError | ForkEmptyError>
  readonly diff: (input: {
    sessionID: SessionSchema.ID
    from?: SessionMessage.ID
    to?: SessionMessage.ID
    context?: number
  }) => Effect.Effect<
    readonly FileDiff.Info[],
    NotFoundError | MessageNotFoundError | TurnRangeError | Snapshot.Error
  >
  readonly view: (input: { sessionID: SessionSchema.ID; idle: number }) => Effect.Effect<void, NotFoundError>
  readonly generate: (input: {
    sessionID: SessionSchema.ID
    prompt: string
  }) => Effect.Effect<{ text: string; tokens: { input: number; output: number; reasoning: number; cache: { read: number; write: number } }; cost: Money.USD }, NotFoundError | GenerateError>
  readonly synthetic: (input: {
    sessionID: SessionSchema.ID
    id?: SessionMessage.ID
    text: string
    description?: string
    metadata?: Record<string, unknown>
    delivery?: SessionInput.Delivery
    resume?: boolean
  }) => Effect.Effect<SessionInbox.Synthetic, NotFoundError | SyntheticConflictError>
  readonly cancelInbox: (input: {
    sessionID: SessionSchema.ID
    inboxID: SessionMessage.ID
  }) => Effect.Effect<void, NotFoundError | InboxConflictError>
  readonly updateInbox: (input: {
    sessionID: SessionSchema.ID
    inboxID: SessionMessage.ID
    delivery: SessionInput.Delivery
  }) => Effect.Effect<void, NotFoundError | InboxConflictError>
  readonly shell: (input: {
    id?: SessionMessage.ID
    sessionID: SessionSchema.ID
    command: string
    resume?: boolean
  }) => Effect.Effect<void, NotFoundError | OperationUnavailableError>
  readonly skill: (input: {
    id?: EventV2.ID
    sessionID: SessionSchema.ID
    skill: string
    resume?: boolean
  }) => Effect.Effect<void, NotFoundError | OperationUnavailableError>
  readonly compact: (input: CompactInput) => Effect.Effect<void, NotFoundError | OperationUnavailableError>
  readonly wait: (id: SessionSchema.ID) => Effect.Effect<void, NotFoundError | OperationUnavailableError>
  readonly active: Effect.Effect<ReadonlySet<SessionSchema.ID>>
  readonly resume: (sessionID: SessionSchema.ID) => Effect.Effect<void, NotFoundError | SessionRunner.RunError>
  readonly interrupt: (sessionID: SessionSchema.ID) => Effect.Effect<void>
  readonly remove: (sessionID: SessionSchema.ID) => Effect.Effect<void, NotFoundError>
  readonly revert: {
    readonly stage: (input: {
      sessionID: SessionSchema.ID
      messageID: SessionMessage.ID
      files?: boolean
    }) => Effect.Effect<Revert.State, NotFoundError | MessageNotFoundError | Snapshot.Error>
    readonly clear: (sessionID: SessionSchema.ID) => Effect.Effect<void, NotFoundError | Snapshot.Error>
    readonly commit: (sessionID: SessionSchema.ID) => Effect.Effect<void, NotFoundError>
  }
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/v2/Session") {}

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const database = yield* Database.Service
    const db = database.db
    const events = yield* EventV2.Service
    const projects = yield* ProjectV2.Service
    const execution = yield* SessionExecution.Service
    const store = yield* SessionStore.Service
    const locations = yield* LocationServiceMap.Service
    const fs = yield* FSUtil.Service
    const llm = yield* LLMClient.Service
    const decodeMessage = Schema.decodeUnknownEffect(SessionMessage.Message)
    const isDurableSessionEvent = Schema.is(SessionEvent.Durable)
    const extraDurableEventTypes = new Set<string>(
      SessionExtraEvent.Event.DurableDefinitions.map((definition) => definition.type),
    )
    const decode = (row: typeof SessionMessageTable.$inferSelect) =>
      decodeMessage({ ...row.data, id: row.id, type: row.type }).pipe(
        Effect.mapError(
          () =>
            new MessageDecodeError({
              sessionID: SessionSchema.ID.make(row.session_id),
              messageID: SessionMessage.ID.make(row.id),
            }),
        ),
      )

    const result = Service.of({
      create: Effect.fn("V2Session.create")(function* (input) {
        const sessionID = input.id ?? SessionSchema.ID.create()
        const recorded = yield* store.get(sessionID)
        if (recorded) return recorded
        const project = yield* projects.resolve(input.location.directory)
        yield* db
          .insert(ProjectTable)
          .values({ id: project.id, worktree: project.directory, vcs: project.vcs?.type, sandboxes: [] })
          .onConflictDoNothing()
          .run()
          .pipe(Effect.orDie)
        const now = Date.now()
        const info = SessionV1.SessionInfo.make({
          id: sessionID,
          parentID: input.parentID,
          slug: Slug.create(),
          version: InstallationVersion,
          projectID: project.id,
          directory: input.location.directory,
          path: path.relative(project.directory, input.location.directory).replaceAll("\\", "/"),
          workspaceID: input.location.workspaceID ? WorkspaceV2.ID.make(input.location.workspaceID) : undefined,
          title: input.title ?? `New session - ${new Date(now).toISOString()}`,
          agent: input.agent,
          model: input.model
            ? {
                id: ModelV2.ID.make(input.model.id),
                providerID: input.model.providerID,
                variant: input.model.variant,
              }
            : undefined,
          cost: 0,
          tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
          metadata: input.metadata,
          time: { created: now, updated: now },
        })
        const projected = yield* events
          .publish(SessionV1.Event.Created, { sessionID, info }, { location: input.location })
          .pipe(
            Effect.as({ type: "created" } as const),
            Effect.catchDefect((defect) => {
              if (!(defect instanceof SessionProjector.SessionAlreadyProjected)) {
                return Effect.die(defect)
              }
              // Concurrent creation lost the projection race. The existing Session identity wins.
              return store
                .get(sessionID)
                .pipe(
                  Effect.flatMap((session) =>
                    session ? Effect.succeed({ type: "existing", session } as const) : Effect.die(defect),
                  ),
                )
            }),
          )
        if (projected.type === "existing") return projected.session
        if (input.permissions !== undefined)
          yield* events.publish(SessionEvent.Permissions, {
            sessionID,
            timestamp: yield* DateTime.now,
            permissions: input.permissions,
          })
        // Recorded sessions are not restored onto replacement synchronized workspaces;
        // that needs an explicit restore API slice (session store is location-bound).
        return yield* result.get(sessionID).pipe(Effect.orDie)
      }),
      get: Effect.fn("V2Session.get")(function* (sessionID) {
        const session = yield* store.get(sessionID)
        if (!session) return yield* new NotFoundError({ sessionID })
        return session
      }),
      list: Effect.fn("V2Session.list")(function* (input = {}) {
        const direction = input.anchor?.direction ?? "next"
        const requestedOrder = input.order ?? "desc"
        const order = direction === "previous" ? (requestedOrder === "asc" ? "desc" : "asc") : requestedOrder
        const sortColumn = SessionTable.time_created
        const conditions: SQL[] = []
        if ("directory" in input) conditions.push(eq(SessionTable.directory, input.directory))
        if (input.workspaceID) conditions.push(eq(SessionTable.workspace_id, input.workspaceID))
        if ("project" in input) conditions.push(eq(SessionTable.project_id, input.project))
        if (input.search) conditions.push(like(SessionTable.title, `%${input.search}%`))
        if (input.parentID === null) conditions.push(isNull(SessionTable.parent_id))
        else if (input.parentID !== undefined) conditions.push(eq(SessionTable.parent_id, input.parentID))
        if (input.archived === true) conditions.push(isNotNull(SessionTable.time_archived))
        else if (input.archived === false) conditions.push(isNull(SessionTable.time_archived))
        if (input.anchor) {
          conditions.push(
            order === "asc"
              ? or(
                  gt(sortColumn, input.anchor.time),
                  and(eq(sortColumn, input.anchor.time), gt(SessionTable.id, input.anchor.id)),
                )!
              : or(
                  lt(sortColumn, input.anchor.time),
                  and(eq(sortColumn, input.anchor.time), lt(SessionTable.id, input.anchor.id)),
                )!,
          )
        }
        const query = db
          .select()
          .from(SessionTable)
          .where(conditions.length > 0 ? and(...conditions) : undefined)
          .orderBy(
            order === "asc" ? asc(sortColumn) : desc(sortColumn),
            order === "asc" ? asc(SessionTable.id) : desc(SessionTable.id),
          )
        const rows = yield* (input.limit === undefined ? query.all() : query.limit(input.limit).all()).pipe(
          Effect.orDie,
        )
        return (direction === "previous" ? rows.toReversed() : rows).map((row) => fromRow(row))
      }),
      messages: Effect.fn("V2Session.messages")(function* (input) {
        yield* result.get(input.sessionID)
        const direction = input.cursor?.direction ?? "next"
        const requestedOrder = input.order ?? "desc"
        const order = direction === "previous" ? (requestedOrder === "asc" ? "desc" : "asc") : requestedOrder
        const anchor = input.cursor
          ? yield* db
              .select({ seq: SessionMessageTable.seq })
              .from(SessionMessageTable)
              .where(
                and(eq(SessionMessageTable.session_id, input.sessionID), eq(SessionMessageTable.id, input.cursor.id)),
              )
              .get()
              .pipe(Effect.orDie)
          : undefined
        if (input.cursor && !anchor) return []
        const boundary = anchor
          ? order === "asc"
            ? gt(SessionMessageTable.seq, anchor.seq)
            : lt(SessionMessageTable.seq, anchor.seq)
          : undefined
        const where = boundary
          ? and(eq(SessionMessageTable.session_id, input.sessionID), boundary)
          : eq(SessionMessageTable.session_id, input.sessionID)
        const query = db
          .select()
          .from(SessionMessageTable)
          .where(where)
          .orderBy(order === "asc" ? asc(SessionMessageTable.seq) : desc(SessionMessageTable.seq))
        const rows = yield* (input.limit === undefined ? query.all() : query.limit(input.limit).all()).pipe(
          Effect.orDie,
        )
        return yield* Effect.forEach(direction === "previous" ? rows.toReversed() : rows, decode)
      }),
      message: Effect.fn("V2Session.message")(function* (input) {
        const stored = yield* store.message(input.messageID)
        return stored?.sessionID === input.sessionID ? stored.message : undefined
      }),
      context: Effect.fn("V2Session.context")(function* (sessionID) {
        yield* result.get(sessionID)
        return yield* store.context(sessionID)
      }),
      events: (input) =>
        Stream.unwrap(
          result
            .get(input.sessionID)
            .pipe(Effect.as(events.durable({ aggregateID: input.sessionID, after: input.after }))),
        ).pipe(
          Stream.filter((event) => isDurableSessionEvent(event) || extraDurableEventTypes.has(event.type)),
          Stream.map((event) => event as unknown as SessionEvent.DurableEvent),
        ),
      history: Effect.fn("V2Session.history")(function* (input) {
        yield* result.get(input.sessionID)
        const page = yield* EventV2.readAggregate(db, {
          ...input,
          aggregateID: input.sessionID,
          manifest: SessionDurable,
        })
        return page
      }),
      prompt: Effect.fn("V2Session.prompt")((input) =>
        Effect.uninterruptible(
          Effect.gen(function* () {
            const session = yield* result.get(input.sessionID)
            const base = yield* resolvePrompt(db, input.prompt)
            const skills = input.prompt.skills?.length
              ? yield* resolveSkills(locations, session.location, input.prompt.skills)
              : undefined
            const prompt = skills?.length
              ? Prompt.make({
                  text: base.text,
                  ...(base.files === undefined ? {} : { files: base.files }),
                  ...(base.agents === undefined ? {} : { agents: base.agents }),
                  skills,
                })
              : base
            const messageID = input.id ?? SessionMessage.ID.create()
            const delivery = input.delivery ?? "steer"
            const expected = {
              sessionID: input.sessionID,
              messageID,
              prompt,
              metadata: input.metadata,
              delivery,
            }
            const admitted = yield* SessionInput.admit(db, events, {
              id: messageID,
              sessionID: input.sessionID,
              prompt,
              metadata: input.metadata,
              delivery,
            }).pipe(
              Effect.catchDefect((defect) =>
                defect instanceof SessionInput.LifecycleConflict
                  ? new PromptConflictError({ sessionID: input.sessionID, messageID })
                  : Effect.die(defect),
              ),
            )
            if (!SessionInput.equivalent(admitted, expected))
              return yield* new PromptConflictError({ sessionID: input.sessionID, messageID })
            if (base.files?.length) {
              const createdAt = DateTime.toEpochMillis(admitted.timeCreated)
              const assets = base.files.flatMap((file, index) => {
                const parsed = SessionMedia.parseDataUri(file.uri)
                const hash = file.uri.startsWith("media:") ? file.uri.slice(6) : parsed ? SessionMedia.hashBytes(parsed.data) : undefined
                if (!hash || !SessionMedia.HASH_PATTERN.test(hash)) return []
                const mime = file.mime.toLowerCase()
                const type = mime.startsWith("image/")
                  ? "image"
                  : mime.startsWith("video/")
                    ? "video"
                    : mime.startsWith("audio/")
                      ? "audio"
                      : mime === "application/pdf" || mime.includes("zip") || mime.includes("officedocument") || mime.includes("opendocument")
                        ? "document"
                        : undefined
                if (!type) return []
                return [
                  SessionAsset.Info.make({
                    id: `${messageID}:file:${index}`,
                    sessionID: input.sessionID,
                    messageID,
                    source: "user",
                    type,
                    mime: file.mime,
                    key: `sha256:${hash}`,
                    ...(file.name === undefined ? {} : { name: file.name }),
                    ...(parsed ? { bytes: parsed.data.byteLength } : {}),
                    hash: SessionAsset.Hash.make(hash),
                    uri: `media:${hash}`,
                    time: { created: createdAt, updated: createdAt },
                  }),
                ]
              })
              for (const asset of assets) {
                yield* events
                  .publish(SessionExtraEvent.AssetAdded, { sessionID: input.sessionID, asset })
                  .pipe(Effect.ignore)
              }
            }
            if (input.resume !== false) yield* execution.wake(admitted.sessionID)
            return admitted
          }),
        ),
      ),
      update: Effect.fn("V2Session.update")(function* (input) {
        const session = yield* result.get(input.sessionID)
        if (input.title !== undefined && input.title.length > 0)
          yield* events.publish(SessionEvent.Renamed, {
            sessionID: session.id,
            timestamp: yield* DateTime.now,
            title: input.title,
          })
        if (input.metadata !== undefined)
          yield* events.publish(SessionEvent.MetadataUpdated, {
            sessionID: session.id,
            timestamp: yield* DateTime.now,
            metadata: input.metadata,
          })
        if (input.permissions !== undefined)
          yield* events.publish(SessionEvent.Permissions, {
            sessionID: session.id,
            timestamp: yield* DateTime.now,
            permissions: input.permissions,
          })
        const currentArchived = session.time.archived ? DateTime.toEpochMillis(session.time.archived) : undefined
        if (input.archivedAt !== undefined && currentArchived !== input.archivedAt)
          yield* events.publish(SessionEvent.Archived, {
            sessionID: session.id,
            timestamp: DateTime.makeUnsafe(input.archivedAt),
          })
        else if (input.archived === true && !session.time.archived)
          yield* events.publish(SessionEvent.Archived, {
            sessionID: session.id,
            timestamp: yield* DateTime.now,
          })
        if (input.archived === false && session.time.archived)
          yield* events.publish(SessionEvent.Unarchived, {
            sessionID: session.id,
            timestamp: yield* DateTime.now,
          })
      }),
      move: Effect.fn("V2Session.move")(function* (input) {
        const session = yield* result.get(input.sessionID)
        const directory = AbsolutePath.make(input.directory)
        const info = yield* fs.stat(directory).pipe(Effect.orElseSucceed(() => undefined))
        if (!info) return yield* new DestinationNotFoundError({ directory })
        if (info.type !== "Directory") return yield* new DestinationNotDirectoryError({ directory })
        const project = yield* projects.resolve(directory)
        const subpath = RelativePath.make(path.relative(project.directory, directory).replaceAll("\\", "/"))
        const location = Location.Ref.make({
          directory,
          workspaceID: session.location.workspaceID,
        })
        yield* events.publish(SessionEvent.Moved, {
          sessionID: session.id,
          timestamp: yield* DateTime.now,
          location,
          subdirectory: subpath,
          projectID: project.id,
          subpath,
        })
        const children = yield* db
          .select({ id: SessionTable.id })
          .from(SessionTable)
          .where(and(eq(SessionTable.parent_id, session.id), eq(SessionTable.directory, session.location.directory)))
          .all()
          .pipe(Effect.orDie)
        yield* Effect.forEach(
          children,
          (child) =>
            result.move({ sessionID: child.id, directory, delivery: input.delivery }).pipe(
              Effect.catch((error) => Effect.logWarning("session move did not reach child", { sessionID: child.id, error })),
            ),
          { discard: true },
        )
      }),
      fork: Effect.fn("V2Session.fork")(function* (input) {
        const parent = yield* result.get(input.sessionID)
        const boundary = yield* db
          .select({ id: SessionMessageTable.id, seq: SessionMessageTable.seq })
          .from(SessionMessageTable)
          .where(
            and(
              eq(SessionMessageTable.session_id, input.sessionID),
              input.before ? eq(SessionMessageTable.id, input.before) : undefined,
            ),
          )
          .orderBy(desc(SessionMessageTable.seq))
          .limit(1)
          .get()
          .pipe(Effect.orDie)
        if (!boundary && input.before)
          return yield* new MessageNotFoundError({ sessionID: input.sessionID, messageID: input.before })
        if (!boundary) return yield* new ForkEmptyError({ sessionID: input.sessionID })
        const sessionID = SessionSchema.ID.create()
        const title = forkTitle(parent.title)
        yield* result.create({
          id: sessionID,
          parentID: parent.id,
          title,
          agent: parent.agent,
          model: parent.model,
          metadata: parent.metadata,
          location: parent.location,
        })
        const rows = yield* db
          .select()
          .from(SessionMessageTable)
          .where(
            and(
              eq(SessionMessageTable.session_id, parent.id),
              input.before ? lt(SessionMessageTable.seq, boundary.seq) : lte(SessionMessageTable.seq, boundary.seq),
            ),
          )
          .orderBy(asc(SessionMessageTable.seq))
          .all()
          .pipe(Effect.orDie)
        if (rows.length > 0) {
          yield* db
            .insert(SessionMessageTable)
            .values(rows.map((row) => ({ ...row, id: SessionMessage.ID.create(), session_id: sessionID })))
            .run()
            .pipe(Effect.orDie)
          const maxSeq = rows.at(-1)!.seq
          yield* db
            .insert(EventSequenceTable)
            .values({ aggregate_id: sessionID, seq: maxSeq })
            .onConflictDoUpdate({
              target: EventSequenceTable.aggregate_id,
              set: { seq: sql`max(seq, excluded.seq)` },
            })
            .run()
            .pipe(Effect.orDie)
        }
        yield* events.publish(SessionEvent.Forked, {
          sessionID,
          timestamp: yield* DateTime.now,
          parentID: parent.id,
          boundary: { type: input.before ? "before" : "through", messageID: boundary.id },
        })
        return yield* result.get(sessionID).pipe(Effect.orDie)
      }),
      diff: Effect.fn("V2Session.diff")(function* (input) {
        const session = yield* result.get(input.sessionID)
        const active = (yield* execution.active).has(input.sessionID)
        return yield* SessionDiff.turn(db, locations, {
          session,
          active,
          from: input.from,
          to: input.to,
          context: input.context,
        })
      }),
      view: Effect.fn("V2Session.view")(function* (input) {
        const session = yield* result.get(input.sessionID)
        if (session.time.viewed && DateTime.toEpochMillis(session.time.viewed) >= input.idle) return
        yield* events.publish(SessionEvent.Viewed, {
          sessionID: session.id,
          timestamp: yield* DateTime.now,
          idle: input.idle,
        })
      }),
      generate: Effect.fn("V2Session.generate")(function* (input) {
        const session = yield* result.get(input.sessionID)
        const response = yield* Effect.gen(function* () {
          const models = yield* SessionRunnerModel.Service
          const agents = yield* AgentV2.Service
          const model = yield* models.resolve(session)
          const agent = yield* agents.select(session.agent)
          const context = yield* store.context(session.id)
          const request = LLM.request({
            model,
            system: [agent.info?.system].filter((part): part is string => !!part).map(SystemPart.make),
            messages: [...toLLMMessages(context, model), Message.user(input.prompt)],
            tools: [],
          })
          return yield* llm.generate(request)
        }).pipe(
          Effect.provide(locations.get(session.location)),
          Effect.mapError((error) =>
            new GenerateError({ message: error instanceof Error ? error.message : String(error) }),
          ),
        )
        const usage = response.usage
        const safe = (value: number | undefined) => Math.max(0, Number.isFinite(value) ? (value ?? 0) : 0)
        const tokens = {
          input: safe(usage?.nonCachedInputTokens),
          output: safe(usage?.visibleOutputTokens),
          reasoning: safe(usage?.reasoningTokens),
          cache: {
            read: safe(usage?.cacheReadInputTokens),
            write: safe(usage?.cacheWriteInputTokens),
          },
        }
        const cost = Money.USD.make(0)
        yield* db
          .update(SessionTable)
          .set({
            cost: sql`${SessionTable.cost} + ${0}`,
            tokens_input: sql`${SessionTable.tokens_input} + ${tokens.input}`,
            tokens_output: sql`${SessionTable.tokens_output} + ${tokens.output}`,
            tokens_reasoning: sql`${SessionTable.tokens_reasoning} + ${tokens.reasoning}`,
            tokens_cache_read: sql`${SessionTable.tokens_cache_read} + ${tokens.cache.read}`,
            tokens_cache_write: sql`${SessionTable.tokens_cache_write} + ${tokens.cache.write}`,
          })
          .where(eq(SessionTable.id, session.id))
          .run()
          .pipe(Effect.orDie)
        const timestamp = yield* DateTime.now
        yield* events.publish(SessionEvent.Usage.Recorded, {
          sessionID: session.id,
          timestamp,
          source: "generate",
          cost,
          tokens,
        })
        yield* events.publish(SessionEvent.Usage.Updated, {
          sessionID: session.id,
          timestamp,
          cost,
          tokens,
        })
        return { text: response.text, tokens, cost }
      }),
      synthetic: Effect.fn("V2Session.synthetic")(function* (input) {
        const session = yield* result.get(input.sessionID)
        const id = input.id ?? SessionMessage.ID.create()
        const delivery = input.delivery ?? "steer"
        const admitted = yield* SessionInput.admitSynthetic(db, events, {
          id,
          sessionID: input.sessionID,
          text: input.text,
          description: input.description,
          metadata: input.metadata,
          delivery,
        }).pipe(
          Effect.catchDefect((defect) =>
            defect instanceof SessionInput.LifecycleConflict
              ? Effect.fail(new SyntheticConflictError({ sessionID: input.sessionID, inputID: id }))
              : Effect.die(defect),
          ),
        )
        if (input.resume !== false && !session.revert) yield* execution.wake(session.id)
        return admitted
      }),
      cancelInbox: Effect.fn("V2Session.cancelInbox")(function* (input) {
        yield* result.get(input.sessionID)
        const row = yield* SessionInput.pendingRow(db, input.sessionID, input.inboxID)
        if (!row) return
        yield* SessionInput.cancel(db, events, { sessionID: input.sessionID, id: input.inboxID }).pipe(
          Effect.catchDefect((defect) =>
            defect instanceof SessionInput.LifecycleConflict
              ? Effect.fail(new InboxConflictError({ sessionID: input.sessionID, inboxID: input.inboxID }))
              : Effect.die(defect),
          ),
        )
      }),
      updateInbox: Effect.fn("V2Session.updateInbox")(function* (input) {
        yield* result.get(input.sessionID)
        const row = yield* SessionInput.pendingRow(db, input.sessionID, input.inboxID)
        if (!row || (row.delivery ?? "steer") === input.delivery)
          return yield* new InboxConflictError({ sessionID: input.sessionID, inboxID: input.inboxID })
        yield* SessionInput.setDelivery(db, events, {
          sessionID: input.sessionID,
          id: input.inboxID,
          delivery: input.delivery,
        }).pipe(
          Effect.catchDefect((defect) =>
            defect instanceof SessionInput.LifecycleConflict
              ? Effect.fail(new InboxConflictError({ sessionID: input.sessionID, inboxID: input.inboxID }))
              : Effect.die(defect),
          ),
        )
        if (input.delivery === "steer") yield* execution.wake(input.sessionID)
      }),
      shell: Effect.fn("V2Session.shell")(function* (input) {
        const session = yield* result.get(input.sessionID)
        const messageID = input.id ?? SessionMessage.ID.create()
        const callID = EventV2.ID.create()
        yield* events.publish(SessionEvent.Shell.Started, {
          sessionID: input.sessionID,
          messageID,
          callID,
          command: input.command,
          timestamp: yield* DateTime.now,
        })
        const output = yield* Effect.promise(() => Shell.runCommand(input.command, session.location.directory))
        yield* events.publish(SessionEvent.Shell.Ended, {
          sessionID: input.sessionID,
          callID,
          output,
          timestamp: yield* DateTime.now,
        })
      }),
      skill: Effect.fn("V2Session.skill")(function* (input) {
        const session = yield* result.get(input.sessionID)
        const skills = yield* SkillV2.Service.use((service) => service.list()).pipe(
          Effect.provide(locations.get(session.location)),
          Effect.catchCause(() => Effect.succeed([])),
        )
        const match = skills.find((item) => item.name === String(input.skill))
        if (!match) return yield* new OperationUnavailableError({ operation: "skill" })
        const timestamp = yield* DateTime.now
        yield* events
          .publish(SessionExtraEvent.SkillActivated, {
            sessionID: input.sessionID,
            id: Skill.ID.make(match.name),
            name: Skill.Name.make(match.name),
            text: match.content,
          })
          .pipe(Effect.ignore)
        yield* events.publish(SessionEvent.Synthetic, {
          sessionID: input.sessionID,
          timestamp,
          messageID: SessionMessage.ID.create(),
          text: `<skill_content name="${match.name}">\n${match.content}\n</skill_content>`,
          description: `Activated skill: ${match.name}`,
        })
        if (input.resume !== false) yield* execution.wake(input.sessionID)
      }),
      switchAgent: Effect.fn("V2Session.switchAgent")(function* (input) {
        yield* result.get(input.sessionID)
        yield* events.publish(SessionEvent.AgentSwitched, {
          sessionID: input.sessionID,
          messageID: SessionMessage.ID.create(),
          timestamp: yield* DateTime.now,
          agent: input.agent,
        })
      }),
      switchModel: Effect.fn("V2Session.switchModel")(function* (input) {
        const session = yield* result.get(input.sessionID)
        if (
          session.model?.providerID === input.model.providerID &&
          session.model.id === input.model.id &&
          (session.model.variant ?? "default") === (input.model.variant ?? "default")
        )
          return
        yield* events.publish(SessionEvent.ModelSwitched, {
          sessionID: input.sessionID,
          messageID: SessionMessage.ID.create(),
          timestamp: yield* DateTime.now,
          model: input.model,
        })
      }),
      compact: Effect.fn("V2Session.compact")(function* (input) {
        yield* result.get(input.sessionID)
        return yield* new OperationUnavailableError({ operation: "compact" })
      }),
      wait: Effect.fn("V2Session.wait")(function* (sessionID) {
        yield* result.get(sessionID)
        // `resume` joins an active drain or starts a no-op one, so this settles either way.
        yield* execution.resume(sessionID).pipe(Effect.ignore)
      }),
      active: execution.active,
      resume: Effect.fn("V2Session.resume")(function* (sessionID) {
        yield* result.get(sessionID)
        yield* execution.resume(sessionID)
      }),
      interrupt: Effect.fn("V2Session.interrupt")((sessionID) =>
        Effect.uninterruptible(execution.interrupt(sessionID)),
      ),
      remove: Effect.fn("V2Session.remove")(function* (sessionID) {
        yield* result.get(sessionID)
        yield* execution.interrupt(sessionID)
        const children = yield* db
          .select({ id: SessionTable.id })
          .from(SessionTable)
          .where(eq(SessionTable.parent_id, sessionID))
          .all()
          .pipe(Effect.orDie)
        yield* Effect.forEach(children, (child) => result.remove(child.id), { concurrency: 1, discard: true })
        const row = yield* db
          .select({
            id: SessionTable.id,
            project_id: SessionTable.project_id,
            slug: SessionTable.slug,
            directory: SessionTable.directory,
            title: SessionTable.title,
            version: SessionTable.version,
            time_created: SessionTable.time_created,
            time_updated: SessionTable.time_updated,
          })
          .from(SessionTable)
          .where(eq(SessionTable.id, sessionID))
          .get()
          .pipe(Effect.orDie)
        if (row) {
          yield* events.publish(SessionV1.Event.Deleted, {
            sessionID,
            info: SessionV1.SessionInfo.make({
              id: SessionSchema.ID.make(row.id),
              slug: row.slug,
              projectID: ProjectV2.ID.make(row.project_id),
              directory: row.directory,
              title: row.title,
              version: row.version,
              time: { created: row.time_created, updated: row.time_updated },
            }),
          })
        }
        yield* events.remove(sessionID)
      }),
      revert: {
        stage: Effect.fn("V2Session.revert.stage")(function* (input) {
          const session = yield* result.get(input.sessionID)
          return yield* SessionRevert.stage({ session, messageID: input.messageID, files: input.files }).pipe(
            Effect.provideService(Database.Service, database),
            Effect.provideService(EventV2.Service, events),
            Effect.provide(locations.get(session.location)),
          )
        }),
        clear: Effect.fn("V2Session.revert.clear")(function* (sessionID) {
          const session = yield* result.get(sessionID)
          yield* SessionRevert.clear(session).pipe(
            Effect.provideService(EventV2.Service, events),
            Effect.provide(locations.get(session.location)),
          )
        }),
        commit: Effect.fn("V2Session.revert.commit")(function* (sessionID) {
          const session = yield* result.get(sessionID)
          yield* SessionRevert.commit(session).pipe(Effect.provideService(EventV2.Service, events))
        }),
      },
    })

    // The task tool lives here, not in the Location built-ins: it needs this service, and a Location tool that imported
    // this module would close a cycle through the Location service graph. Agents belong to the parent Session's Location,
    // so they resolve through the Location service map at call time.
    const tools = yield* ApplicationTools.Service

    // Agents belong to the parent Session's Location. Providing the cached Location layer reuses the same service
    // instance the runner resolved its own agent from.
    const agentsAt = (location: Location.Ref) =>
      Effect.gen(function* () {
        return yield* AgentV2.Service
      }).pipe(Effect.provide(locations.get(location)))

    yield* tools
      .register({
        task: TaskTool.make(
          result,
          (id, location) => agentsAt(location).pipe(Effect.flatMap((agents) => agents.get(id))),
          (location) =>
            agentsAt(location).pipe(
              Effect.flatMap((agents) => agents.all()),
              Effect.map((all) => all.filter((agent) => agent.mode !== "primary" && !agent.hidden)),
            ),
          (input) =>
            Effect.gen(function* () {
              const config = yield* Config.Service
              const resolved = SubagentModels.resolve(
                { subagent_models: Config.latest(yield* config.entries(), "subagent_models") },
                { agent: input.agent, background: input.background },
              )
              if (!resolved) return undefined
              return {
                id: ModelV2.ID.make(resolved.id),
                providerID: ProviderV2.ID.make(resolved.providerID),
              } satisfies ModelV2.Ref
            }).pipe(
              Effect.provide(locations.get(input.location)),
              Effect.catchCause(() => Effect.succeed(undefined)),
            ),
        ),
      })
      .pipe(Effect.orDie)

    return result
  }),
)

const resolvePrompt = Effect.fnUntraced(function* (db: Database.Interface["db"], input: PromptInput.Prompt) {
  yield* SessionMedia.storePromptFiles(db, input.files)
  return Prompt.make({
    text: input.text,
    agents: input.agents,
    files: input.files?.map((file) => {
      const dataMime = file.uri.match(/^data:([^;,]+)[;,]/i)?.[1]
      const target = URL.canParse(file.uri) ? new URL(file.uri).pathname : (file.name ?? file.uri)
      return {
        ...file,
        mime: dataMime ?? (target.endsWith("/") ? "application/x-directory" : FSUtil.mimeType(target)),
      }
    }),
  })
})

const resolveSkills = (
  locations: Context.Service.Shape<typeof LocationServiceMap.Service>,
  location: Location.Ref,
  skills: NonNullable<PromptInput.Prompt["skills"]>,
) =>
  Effect.gen(function* () {
    const service = yield* SkillV2.Service
    const available = yield* service.list()
    return skills.map((attachment) => {
      const match = available.find((skill) => skill.name === String(attachment.id))
      return {
        id: attachment.id,
        name: Skill.Name.make(match?.name ?? String(attachment.id)),
        ...(match === undefined ? {} : { text: match.content }),
        ...(attachment.mention === undefined ? {} : { mention: attachment.mention }),
      }
    })
  }).pipe(Effect.provide(locations.get(location)))

const forkTitle = (value: string) => {
  const match = value.match(/^(.+) \(fork #(\d+)\)$/)
  if (match) return `${match[1]} (fork #${Number.parseInt(match[2]!, 10) + 1})`
  return `${value} (fork #1)`
}

export const node = makeGlobalNode({
  service: Service,
  layer: layer.pipe(Layer.orDie),
  deps: [
    Database.node,
    EventV2.node,
    ProjectV2.node,
    SessionExecution.node,
    SessionStore.node,
    LocationServiceMap.node,
    SessionProjector.node,
    ApplicationTools.node,
    FSUtil.node,
    llmClient,
  ],
})
