import { ConfigV1 } from "@coderrupee/core/v1/config/config"
import { EventV2 } from "@coderrupee/core/event"
import { EventManifest } from "@/event-manifest"
import { InstanceDisposed } from "@/server/event"
import "@coderrupee/core/account"
import "@/server/event"
import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiError, HttpApiGroup, OpenApi } from "effect/http-api"
import semver from "semver"
import { described } from "./metadata"

const GlobalHealth = Schema.Struct({
  healthy: Schema.Literal(true),
  version: Schema.String,
})

const SyncEventSchemas = EventManifest.Latest.values()
  .flatMap((definition) => {
    if (!definition.durable) return []
    return [
      Schema.Struct({
        type: Schema.Literal("sync"),
        id: EventV2.ID,
        syncEvent: Schema.Struct({
          type: Schema.Literal(EventV2.versionedType(definition.type, definition.durable.version)),
          id: EventV2.ID,
          created: Schema.Finite,
          seq: Schema.Finite,
          aggregateID: Schema.String,
          data: definition.data,
        }),
      }).annotate({ identifier: `SyncEvent.${definition.type}` }),
    ]
  })
  .toArray()

const GlobalEventSchema = Schema.Struct({
  directory: Schema.String,
  project: Schema.optional(Schema.String),
  workspace: Schema.optional(Schema.String),
  payload: Schema.Union([
    ...EventManifest.Latest.values()
      .map((definition) =>
        Schema.Struct({ id: EventV2.ID, type: Schema.Literal(definition.type), properties: definition.data }),
      )
      .toArray(),
    InstanceDisposed,
    ...SyncEventSchemas,
  ]),
}).annotate({ identifier: "GlobalEvent" })

export const GlobalUpgradeInput = Schema.Struct({
  target: Schema.String.check(
    Schema.makeFilter((value) => (semver.valid(value) === null ? "Expected a semantic version" : undefined)),
  ),
})

const GlobalUpgradeResult = Schema.Union([
  Schema.Struct({
    success: Schema.Literal(true),
    version: Schema.String,
  }),
  Schema.Struct({
    success: Schema.Literal(false),
    error: Schema.String,
  }),
])

const GlobalDiagnostics = Schema.Struct({
  version: Schema.String,
  channel: Schema.String,
  keyring: Schema.Struct({ backend: Schema.String, credentials: Schema.Int }),
  doctor: Schema.Struct({
    checks: Schema.Array(Schema.Struct({
      id: Schema.String,
      label: Schema.String,
      status: Schema.Literals(["pass", "warn", "fail", "info"]),
      detail: Schema.optional(Schema.String),
      hint: Schema.optional(Schema.String),
    })),
    ok: Schema.Boolean,
  }),
  history: Schema.Array(Schema.Struct({
    fromVersion: Schema.String,
    toVersion: Schema.String,
    channel: Schema.String,
    date: Schema.String,
  })),
})

const GlobalRollbackResult = Schema.Union([
  Schema.Struct({ success: Schema.Literal(true), version: Schema.String }),
  Schema.Struct({ success: Schema.Literal(false), error: Schema.String }),
])

export const GlobalPaths = {
  health: "/global/health",
  event: "/global/event",
  config: "/global/config",
  dispose: "/global/dispose",
  upgrade: "/global/upgrade",
  diagnostics: "/global/diagnostics",
  rollback: "/global/rollback",
} as const

export const GlobalApi = HttpApi.make("global").add(
  HttpApiGroup.make("global")
    .add(
      HttpApiEndpoint.get("health", GlobalPaths.health, {
        success: described(GlobalHealth, "Health information"),
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "global.health",
          summary: "Get health",
          description: "Get health information about the CoderRupee server.",
        }),
      ),
      HttpApiEndpoint.get("event", GlobalPaths.event, {
        success: GlobalEventSchema,
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "global.event",
          summary: "Get global events",
          description: "Subscribe to global events from the CoderRupee system using server-sent events.",
        }),
      ),
      HttpApiEndpoint.get("configGet", GlobalPaths.config, {
        success: described(ConfigV1.Info, "Get global config info"),
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "global.config.get",
          summary: "Get global configuration",
          description: "Retrieve the current global CoderRupee configuration settings and preferences.",
        }),
      ),
      HttpApiEndpoint.patch("configUpdate", GlobalPaths.config, {
        payload: ConfigV1.Info,
        success: described(ConfigV1.Info, "Successfully updated global config"),
        error: HttpApiError.BadRequest,
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "global.config.update",
          summary: "Update global configuration",
          description: "Update global CoderRupee configuration settings and preferences.",
        }),
      ),
      HttpApiEndpoint.post("dispose", GlobalPaths.dispose, {
        success: described(Schema.Boolean, "Global disposed"),
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "global.dispose",
          summary: "Dispose instance",
          description: "Clean up and dispose all CoderRupee instances, releasing all resources.",
        }),
      ),
      HttpApiEndpoint.post("upgrade", GlobalPaths.upgrade, {
        payload: GlobalUpgradeInput,
        success: described(GlobalUpgradeResult, "Upgrade result"),
        error: HttpApiError.BadRequest,
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "global.upgrade",
          summary: "Upgrade coderrupee",
          description: "Upgrade coderrupee to the specified version.",
        }),
      ),
      HttpApiEndpoint.get("diagnostics", GlobalPaths.diagnostics, {
        success: described(GlobalDiagnostics, "Get local diagnostics"),
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "global.diagnostics",
          summary: "Get local diagnostics",
          description: "Run local doctor checks and report keyring and update history status.",
        }),
      ),
      HttpApiEndpoint.post("rollback", GlobalPaths.rollback, {
        success: described(GlobalRollbackResult, "Rollback the last update"),
      }).annotateMerge(
        OpenApi.annotations({
          identifier: "global.rollback",
          summary: "Rollback the last update",
          description: "Reinstall the version recorded before the last successful update.",
        }),
      ),
    )
    .annotateMerge(OpenApi.annotations({ title: "global", description: "Global server routes." })),
)
