import { Artifact } from "@coderrupee/schema/artifact"
import { BlobStore } from "@coderrupee/schema/blob-store"
import { EventLog } from "@coderrupee/schema/event-log"
import { SessionStats } from "@coderrupee/schema/session-stats"
import { SessionTransfer } from "@coderrupee/schema/session-transfer"
import { FileSystem } from "@coderrupee/schema/filesystem"
import { InstructionEntry } from "@coderrupee/schema/instruction-entry"
import { Location } from "@coderrupee/schema/location"
import { NonNegativeInt } from "@coderrupee/schema/schema"
import { Session } from "@coderrupee/schema/session"
import { SessionAsset } from "@coderrupee/schema/session-asset"
import { SessionContextUsage } from "@coderrupee/schema/session-context-usage"
import { SessionEvent } from "@coderrupee/schema/session-event"
import { Skill } from "@coderrupee/schema/skill"
import { SessionMessage } from "@coderrupee/schema/session-message"
import { Schema, SchemaGetter } from "effect"
import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema, OpenApi } from "effect/http-api"
import {
  ConflictError,
  FileNotFoundError,
  InvalidRequestError,
  ResourceNotFoundError,
  SessionNotFoundError,
  ServiceUnavailableError,
  UnknownError,
} from "../errors"
import { LocationQuery, locationQueryOpenApi } from "./location"

const BooleanFromString = Schema.Literals(["true", "false"]).pipe(
  Schema.decodeTo(Schema.Boolean, {
    decode: SchemaGetter.transform((value) => value === "true"),
    encode: SchemaGetter.transform((value): "true" | "false" => (value ? "true" : "false")),
  }),
)

export const SessionLogItem = Schema.Union([SessionEvent.Durable, EventLog.Synced]).annotate({
  identifier: "SessionLogItem",
})
export type SessionLogItem = typeof SessionLogItem.Type

export const SessionLogQuery = Schema.Struct({
  after: Schema.NumberFromString.pipe(Schema.decodeTo(NonNegativeInt), Schema.optional),
  follow: BooleanFromString.pipe(Schema.optional),
})

const WriteQuery = Schema.Struct({
  ...LocationQuery.fields,
  path: Schema.String,
})

const WellknownPayload = Schema.Struct({
  url: Schema.String,
})

const AssetQuery = Schema.Struct({
  type: Schema.optional(Schema.Union([Schema.String, Schema.Array(Schema.String)])),
  hash: Schema.optional(Schema.String),
  order: Schema.optional(SessionAsset.Order),
  counts: Schema.optional(BooleanFromString),
  source: Schema.optional(SessionAsset.Source),
  messageID: Schema.optional(SessionMessage.ID),
  distinct: Schema.optional(BooleanFromString),
  limit: Schema.optional(Schema.NumberFromString),
  cursor: Schema.optional(SessionAsset.ListCursor),
})

const ContextUsageQuery = Schema.Struct({
  topItems: Schema.optional(Schema.NumberFromString),
  includeText: Schema.optional(BooleanFromString),
})

const ContextRawQuery = Schema.Struct({
  includePrompt: Schema.optional(BooleanFromString),
})

export const MigrationV1Status = Schema.Union([
  Schema.Struct({ status: Schema.Literals(["required", "completed"]) }),
  Schema.Struct({
    status: Schema.Literal("running"),
    progress: Schema.Struct({
      label: Schema.String,
      numerator: Schema.optional(NonNegativeInt),
      denominator: Schema.optional(NonNegativeInt),
    }),
  }),
  Schema.Struct({ status: Schema.Literal("error"), error: Schema.String }),
]).annotate({ identifier: "ExperimentalMigrationV1Status" })
export type MigrationV1Status = typeof MigrationV1Status.Type

export const makeExperimentalGroup = (_locationMiddleware: any) =>
  HttpApiGroup.make("server.experimental")
    .add(
      HttpApiEndpoint.get("experimental.session.log", "/api/experimental/session/:sessionID/log", {
        params: { sessionID: Session.ID },
        query: SessionLogQuery,
        success: HttpApiSchema.StreamSse({ data: SessionLogItem }),
        error: SessionNotFoundError,
      })
        .annotateMerge(
          OpenApi.annotations({
            identifier: "v2.experimental.session.log",
            summary: "Stream session durable log",
            description:
              "Replay durable Session events after an aggregate sequence, emit a log.synced watermark, then follow new events.",
          }),
        ),
    )
    .add(
      HttpApiEndpoint.get("experimental.session.asset.list", "/api/experimental/session/:sessionID/asset", {
        params: { sessionID: Session.ID },
        query: AssetQuery,
        success: SessionAsset.ListResponse,
        error: [SessionNotFoundError, ServiceUnavailableError],
      })
        .annotateMerge(locationQueryOpenApi)
        .annotateMerge(
          OpenApi.annotations({
            identifier: "v2.experimental.session.asset.list",
            summary: "List session assets",
            description:
              "List media assets attached to a session's messages, with their content-addressed media: blob references.",
          }),
        ),
    )
    .add(
      HttpApiEndpoint.post("experimental.file.write", "/api/experimental/fs/write", {
        query: WriteQuery,
        payload: Schema.Struct({ content: Schema.String }),
        success: Location.response(FileSystem.Write),
        error: [InvalidRequestError, ServiceUnavailableError],
      })
        .annotateMerge(locationQueryOpenApi)
        .annotateMerge(
          OpenApi.annotations({
            identifier: "v2.experimental.file.write",
            summary: "Write file",
            description: "Write a file inside the requested location or the server temporary directory.",
          }),
        ),
    )
    .add(
      HttpApiEndpoint.post("experimental.integration.wellknown", "/api/experimental/integration/wellknown", {
        query: LocationQuery,
        payload: WellknownPayload,
        success: HttpApiSchema.NoContent,
        error: [InvalidRequestError, ServiceUnavailableError],
      })
        .annotateMerge(locationQueryOpenApi)
        .annotateMerge(
          OpenApi.annotations({
            identifier: "v2.experimental.integration.wellknown",
            summary: "Add well-known integration",
            description: "Run the well-known authentication command for a service URL and store its credential.",
          }),
        ),
    )
    .add(
      HttpApiEndpoint.get("experimental.migration.v1.status", "/api/experimental/migration/v1", {
        success: MigrationV1Status,
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "v2.experimental.migration.v1.status",
          summary: "Get v1 migration status",
          description: "Report whether legacy v1 data migration is required, running, completed or failed.",
        }),
      ),
    )
    .add(
      HttpApiEndpoint.patch("experimental.configUpdate", "/api/experimental/config", {
        payload: Schema.Struct({
          automations: Schema.optional(Schema.Boolean),
          timezone: Schema.optional(Schema.String),
          username: Schema.optional(Schema.String),
          shell: Schema.optional(Schema.String),
          model: Schema.optional(Schema.String),
          default_agent: Schema.optional(Schema.String),
          share: Schema.optional(Schema.String),
          update: Schema.optional(Schema.Unknown),
          permissions: Schema.optional(Schema.Unknown),
          policies: Schema.optional(Schema.Unknown),
          experimental: Schema.optional(Schema.Unknown),
          mcp: Schema.optional(Schema.Unknown),
          providers: Schema.optional(Schema.Unknown),
          instructions: Schema.optional(Schema.Unknown),
          skills: Schema.optional(Schema.Unknown),
          plugins: Schema.optional(Schema.Unknown),
          commands: Schema.optional(Schema.Unknown),
          agents: Schema.optional(Schema.Unknown),
          formatter: Schema.optional(Schema.Unknown),
          lsp: Schema.optional(Schema.Unknown),
          snapshots: Schema.optional(Schema.Boolean),
        }),
        success: HttpApiSchema.NoContent,
        error: [InvalidRequestError, ServiceUnavailableError],
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.config.update",
          summary: "Update global configuration",
          description: "Patch supported fields in the highest-precedence global configuration document.",
        }),
      ),
    )
    .add(
      HttpApiEndpoint.get("experimental.flagGet", "/api/experimental/flag", {
        query: LocationQuery,
        success: Location.response(Schema.Record(Schema.String, Schema.Boolean)),
      })
        .annotateMerge(locationQueryOpenApi)
        .annotateMerge(
          OpenApi.annotations({
            identifier: "experimental.flag.get",
            summary: "Get feature flags",
            description: "Return the resolved feature flags the location's clients may act on, keyed by flag name.",
          }),
        ),
    )
    .add(
      HttpApiEndpoint.get("experimental.sessionInstructionsList", "/api/experimental/session/:sessionID/instructions/entries", {
        params: { sessionID: Session.ID },
        success: Schema.Struct({ data: Schema.Array(InstructionEntry.Info) }),
        error: SessionNotFoundError,
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.sessionInstructionsList",
          summary: "List session instruction entries",
        }),
      ),
    )
    .add(
      HttpApiEndpoint.put("experimental.sessionInstructionsSet", "/api/experimental/session/:sessionID/instructions/entries/:key", {
        params: { sessionID: Session.ID, key: InstructionEntry.Key },
        payload: Schema.Struct({ value: Schema.Json }),
        success: Schema.Struct({ data: InstructionEntry.Info }),
        error: [InvalidRequestError, SessionNotFoundError],
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.sessionInstructionsSet",
          summary: "Set session instruction entry",
        }),
      ),
    )
    .add(
      HttpApiEndpoint.delete("experimental.sessionInstructionsRemove", "/api/experimental/session/:sessionID/instructions/entries/:key", {
        params: { sessionID: Session.ID, key: InstructionEntry.Key },
        success: HttpApiSchema.NoContent,
        error: SessionNotFoundError,
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.sessionInstructionsRemove",
          summary: "Remove session instruction entry",
        }),
      ),
    )
    .add(
      HttpApiEndpoint.get("experimental.sessionContextUsage", "/api/experimental/session/:sessionID/context/usage", {
        params: { sessionID: Session.ID },
        query: ContextUsageQuery,
        success: Schema.Struct({ data: SessionContextUsage.Info }),
        error: SessionNotFoundError,
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.session.contextUsage",
          summary: "Get session context usage",
          description:
            "Compute per-step provider-delta context occupancy and bucket breakdown for a session's active epoch.",
        }),
      ),
    )
    .add(
      HttpApiEndpoint.get("experimental.sessionContextRaw", "/api/experimental/session/:sessionID/context/raw", {
        params: { sessionID: Session.ID },
        query: ContextRawQuery,
        success: Schema.Struct({ data: SessionContextUsage.RawInfo }),
        error: SessionNotFoundError,
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.session.contextRaw",
          summary: "Get ordered raw session context index",
          description:
            "Return a lightweight wire-ordered index of system prompt slices, tool definitions, and active epoch messages.",
        }),
      ),
    )
    .add(
      HttpApiEndpoint.post("experimental.sessionSkill", "/api/experimental/session/:sessionID/skill", {
        params: { sessionID: Session.ID },
        payload: Schema.Struct({ id: Skill.ID, resume: Schema.optional(Schema.Boolean) }),
        success: HttpApiSchema.NoContent,
        error: [SessionNotFoundError, InvalidRequestError],
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.session.skill",
          summary: "Activate skill",
          description: "Activate a skill for a session by appending a skill message and resuming execution.",
        }),
      ),
    )
    .add(
      HttpApiEndpoint.get("experimental.blobList", "/api/experimental/blob", {
        success: Schema.Struct({ data: Schema.Array(BlobStore.Info) }),
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.blobList",
          summary: "List blobs",
        }),
      ),
    )
    .add(
      HttpApiEndpoint.get("experimental.blobGet", "/api/experimental/blob/:blobID", {
        params: { blobID: BlobStore.ID },
        success: Schema.Struct({ data: BlobStore.Info }),
        error: ResourceNotFoundError,
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.blobGet",
          summary: "Get blob metadata",
        }),
      ),
    )
    .add(
      HttpApiEndpoint.get("experimental.blobContent", "/api/experimental/blob/:blobID/content", {
        params: { blobID: BlobStore.ID },
        success: Schema.Uint8Array.pipe(HttpApiSchema.asUint8Array()),
        error: FileNotFoundError,
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.blobContent",
          summary: "Read blob content",
        }),
      ),
    )
    .add(
      HttpApiEndpoint.post("experimental.blobCreate", "/api/experimental/blob", {
        payload: Schema.Struct({
          mime: Schema.String,
          data: Schema.String.annotate({ description: "Base64 encoded blob content" }),
          name: Schema.optional(Schema.String),
        }),
        success: Schema.Struct({ data: BlobStore.Info }),
        error: InvalidRequestError,
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.blobCreate",
          summary: "Create blob",
        }),
      ),
    )
    .add(
      HttpApiEndpoint.patch("experimental.blobUpdate", "/api/experimental/blob/:blobID", {
        params: { blobID: BlobStore.ID },
        payload: Schema.Struct({
          mime: Schema.optional(Schema.String),
          name: Schema.optional(Schema.String),
        }),
        success: Schema.Struct({ data: BlobStore.Info }),
        error: ResourceNotFoundError,
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.blobUpdate",
          summary: "Update blob metadata",
        }),
      ),
    )
    .add(
      HttpApiEndpoint.delete("experimental.blobRemove", "/api/experimental/blob/:blobID", {
        params: { blobID: BlobStore.ID },
        success: HttpApiSchema.NoContent,
        error: ResourceNotFoundError,
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.blobRemove",
          summary: "Delete blob",
        }),
      ),
    )
    .add(
      HttpApiEndpoint.post("experimental.location.scratch", "/api/experimental/location/scratch", {
        success: Location.PublicRef,
        error: [InvalidRequestError, ServiceUnavailableError],
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.location.scratch",
          summary: "Create a scratch location",
          description: "Create a persistent working directory for a session without a project.",
        }),
      ),
    )
    .add(
      HttpApiEndpoint.get("experimental.session.stats", "/api/experimental/session/stats", {
        query: Schema.Struct({
          from: Schema.NumberFromString.pipe(Schema.optional),
          to: Schema.NumberFromString.pipe(Schema.optional),
          project: Schema.String.pipe(Schema.optional),
          timezone: Schema.String.pipe(Schema.optional),
          tools: SessionStats.ToolMode.pipe(Schema.optional),
        }),
        success: Schema.Struct({ data: SessionStats.Info }),
        error: InvalidRequestError,
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.session.stats",
          summary: "Get session statistics",
          description: "Aggregate local session activity, usage, and tool reliability for a time range.",
        }),
      ),
    )
    .add(
      HttpApiEndpoint.post("experimental.session.import", "/api/experimental/session/import", {
        payload: Schema.Struct({
          ...SessionTransfer.Data.fields,
          location: Location.Ref.pipe(Schema.optional),
        }),
        success: Schema.Struct({ data: Session.Info }),
        error: [ConflictError, InvalidRequestError],
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.session.import",
          summary: "Import session",
          description: "Import a projected session transcript at the requested location.",
        }),
      ),
    )
    .add(
      HttpApiEndpoint.get("experimental.session.export", "/api/experimental/session/:sessionID/export", {
        params: { sessionID: Session.ID },
        query: Schema.Struct({ sanitize: BooleanFromString.pipe(Schema.optional) }),
        success: Schema.Struct({ data: SessionTransfer.Data }),
        error: [SessionNotFoundError, UnknownError],
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.session.export",
          summary: "Export session",
          description: "Export a complete projected session transcript.",
        }),
      ),
    )
    .add(
      HttpApiEndpoint.post("experimental.session.wait", "/api/experimental/session/:sessionID/wait", {
        params: { sessionID: Session.ID },
        success: HttpApiSchema.NoContent,
        error: [SessionNotFoundError, ServiceUnavailableError],
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.session.waitAlias",
          summary: "Wait for session",
          description: "Wait until the session's agent loop is idle.",
        }),
      ),
    )
    .add(
      HttpApiEndpoint.get("experimental.artifacts.list", "/api/experimental/artifacts", {
        query: Schema.Struct({
          ...LocationQuery.fields,
          sessionID: Session.ID.pipe(Schema.optional),
          provider: Schema.String.pipe(Schema.optional),
        }),
        success: Location.response(Schema.Array(Artifact.Info)),
        error: [InvalidRequestError, ResourceNotFoundError, ServiceUnavailableError],
      })
        .annotateMerge(locationQueryOpenApi)
        .annotateMerge(
          OpenApi.annotations({
            identifier: "experimental.artifacts.list",
            summary: "List artifacts",
            description: "List locally stored artifacts, optionally filtered by session or provider.",
          }),
        ),
    )
    .add(
      HttpApiEndpoint.post("experimental.artifacts.create", "/api/experimental/artifacts", {
        query: LocationQuery,
        payload: Artifact.CreateInput,
        success: Location.response(Artifact.Info),
        error: [InvalidRequestError, ResourceNotFoundError, ServiceUnavailableError],
      })
        .annotateMerge(locationQueryOpenApi)
        .annotateMerge(
          OpenApi.annotations({
            identifier: "experimental.artifacts.create",
            summary: "Create artifact",
            description: "Create a locally stored static artifact from a set of files.",
          }),
        ),
    )
    .add(
      HttpApiEndpoint.get("experimental.artifacts.providers", "/api/experimental/artifacts/providers", {
        query: LocationQuery,
        success: Location.response(Schema.Array(Artifact.Provider)),
      })
        .annotateMerge(locationQueryOpenApi)
        .annotateMerge(
          OpenApi.annotations({
            identifier: "experimental.artifacts.providers",
            summary: "List artifact providers",
            description: "List available artifact providers.",
          }),
        ),
    )
    .add(
      HttpApiEndpoint.get("experimental.artifacts.get", "/api/experimental/artifacts/:artifactID", {
        params: { artifactID: Artifact.ID },
        query: LocationQuery,
        success: Location.response(Artifact.Content),
        error: [InvalidRequestError, FileNotFoundError, ResourceNotFoundError, ServiceUnavailableError],
      })
        .annotateMerge(locationQueryOpenApi)
        .annotateMerge(
          OpenApi.annotations({
            identifier: "experimental.artifacts.get",
            summary: "Get artifact",
            description: "Read an artifact's metadata and files.",
          }),
        ),
    )
    .add(
      HttpApiEndpoint.patch("experimental.artifacts.update", "/api/experimental/artifacts/:artifactID", {
        params: { artifactID: Artifact.ID },
        query: LocationQuery,
        payload: Artifact.UpdateInput,
        success: Location.response(Artifact.Info),
        error: [InvalidRequestError, ResourceNotFoundError, ServiceUnavailableError],
      })
        .annotateMerge(locationQueryOpenApi)
        .annotateMerge(
          OpenApi.annotations({
            identifier: "experimental.artifacts.update",
            summary: "Update artifact",
            description: "Update an artifact's metadata and files.",
          }),
        ),
    )
    .add(
      HttpApiEndpoint.delete("experimental.artifacts.delete", "/api/experimental/artifacts/:artifactID", {
        params: { artifactID: Artifact.ID },
        query: LocationQuery,
        success: HttpApiSchema.NoContent,
        error: [ResourceNotFoundError, ServiceUnavailableError],
      })
        .annotateMerge(locationQueryOpenApi)
        .annotateMerge(
          OpenApi.annotations({
            identifier: "experimental.artifacts.delete",
            summary: "Delete artifact",
            description: "Delete an artifact and its files.",
          }),
        ),
    )
    .add(
      HttpApiEndpoint.get("experimental.artifacts.view", "/api/experimental/artifacts/:artifactID/view/*", {
        params: { artifactID: Artifact.ID },
        query: LocationQuery,
        success: Schema.Uint8Array.pipe(HttpApiSchema.asUint8Array()),
        error: [FileNotFoundError, InvalidRequestError, ResourceNotFoundError, ServiceUnavailableError],
      })
        .annotateMerge(locationQueryOpenApi)
        .annotateMerge(
          OpenApi.annotations({
            identifier: "experimental.artifacts.view",
            summary: "View artifact file",
            description: "Serve one file from a locally stored artifact.",
          }),
        ),
    )
    .annotateMerge(
      OpenApi.annotations({
        title: "experimental",
        description: "Experimental session log, file, blob, context, config and integration routes.",
      }),
    )

