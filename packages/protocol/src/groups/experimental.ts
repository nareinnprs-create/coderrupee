import { BlobStore } from "@coderrupee/schema/blob-store"
import { EventLog } from "@coderrupee/schema/event-log"
import { FileSystem } from "@coderrupee/schema/filesystem"
import { InstructionEntry } from "@coderrupee/schema/instruction-entry"
import { Location } from "@coderrupee/schema/location"
import { NonNegativeInt } from "@coderrupee/schema/schema"
import { Session } from "@coderrupee/schema/session"
import { SessionAsset } from "@coderrupee/schema/session-asset"
import { SessionEvent } from "@coderrupee/schema/session-event"
import { SessionMessage } from "@coderrupee/schema/session-message"
import { Schema, SchemaGetter } from "effect"
import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema, OpenApi } from "effect/http-api"
import {
  FileNotFoundError,
  InvalidRequestError,
  ResourceNotFoundError,
  SessionNotFoundError,
  ServiceUnavailableError,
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
  type: Schema.optional(Schema.String),
  hash: Schema.optional(Schema.String),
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
        success: Location.response(Schema.Array(SessionAsset.Info)),
        error: SessionNotFoundError,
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
        success: Schema.Struct({
          updated: Schema.Boolean,
          config: Schema.Record(Schema.String, Schema.Unknown),
        }),
        error: [InvalidRequestError, ServiceUnavailableError],
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.configUpdate",
          summary: "Patch experimental config",
          description: "Merge a partial configuration document into the global CoderRupee config file.",
        }),
      ),
    )
    .add(
      HttpApiEndpoint.get("experimental.flagGet", "/api/experimental/flag", {
        success: Schema.Struct({ flags: Schema.Record(Schema.String, Schema.Boolean) }),
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.flagGet",
          summary: "Get feature flags",
          description: "Return the local feature flag values resolved from config and environment.",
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
        success: Schema.Struct({
          data: Schema.Struct({
            messages: NonNegativeInt,
            tokens: Schema.Struct({
              input: Schema.Finite,
              output: Schema.Finite,
              reasoning: Schema.Finite,
              cache: Schema.Struct({ read: Schema.Finite, write: Schema.Finite }),
            }),
            contextTokens: NonNegativeInt,
            cost: Schema.Finite,
          }),
        }),
        error: SessionNotFoundError,
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.sessionContextUsage",
          summary: "Get session context usage",
        }),
      ),
    )
    .add(
      HttpApiEndpoint.get("experimental.sessionContextRaw", "/api/experimental/session/:sessionID/context/raw", {
        params: { sessionID: Session.ID },
        success: Schema.Struct({ data: Schema.Array(SessionMessage.Message) }),
        error: SessionNotFoundError,
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.sessionContextRaw",
          summary: "Get raw session context",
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
    .annotateMerge(
      OpenApi.annotations({
        title: "experimental",
        description: "Experimental session log, file, blob, context, config and integration routes.",
      }),
    )

