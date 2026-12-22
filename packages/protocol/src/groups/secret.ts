import { EnvSecret } from "@coderrupee/schema/secret"
import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema, OpenApi } from "effect/http-api"
import { InvalidRequestError, ResourceNotFoundError } from "../errors"

const IDParams = { secretID: EnvSecret.ID }

export const SecretGroup = HttpApiGroup.make("server.secret")
  .add(
    HttpApiEndpoint.get("secret.list", "/api/secret", {
      query: Schema.Struct({
        scope: Schema.optional(EnvSecret.Scope),
        projectID: Schema.optional(Schema.String),
      }),
      success: Schema.Array(EnvSecret.Summary),
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "v2.secret.list",
        summary: "List environment secrets",
        description: "List secret metadata summaries. Secret values are write-only and never returned.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get("secret.get", "/api/secret/:secretID", {
      params: IDParams,
      success: EnvSecret.Metadata,
      error: ResourceNotFoundError,
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "v2.secret.get",
        summary: "Get environment secret metadata",
        description: "Get metadata for one environment secret without its value.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.put("secret.set", "/api/secret", {
      payload: EnvSecret.SetInput,
      success: EnvSecret.Metadata,
      error: InvalidRequestError,
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "v2.secret.set",
        summary: "Set environment secret",
        description: "Create or replace an encrypted environment secret in global or project scope.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.delete("secret.remove", "/api/secret/:secretID", {
      params: IDParams,
      success: HttpApiSchema.NoContent,
      error: ResourceNotFoundError,
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "v2.secret.remove",
        summary: "Remove environment secret",
        description: "Delete an environment secret.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get("secret.experimentalList", "/api/experimental/secret", {
      query: Schema.Struct({
        scope: Schema.optional(EnvSecret.Scope),
        projectID: Schema.optional(Schema.String),
        directory: Schema.optional(Schema.String),
      }),
      success: Schema.Array(EnvSecret.Summary),
    }),
  )
  .add(
    HttpApiEndpoint.get("secret.experimentalGet", "/api/experimental/secret/:secretID", {
      params: IDParams,
      success: EnvSecret.Metadata,
      error: ResourceNotFoundError,
    }),
  )
  .add(
    HttpApiEndpoint.put("secret.experimentalSet", "/api/experimental/secret", {
      payload: EnvSecret.SetInput,
      success: EnvSecret.Metadata,
      error: InvalidRequestError,
    }),
  )
  .add(
    HttpApiEndpoint.delete("secret.experimentalRemove", "/api/experimental/secret/:secretID", {
      params: IDParams,
      success: HttpApiSchema.NoContent,
      error: ResourceNotFoundError,
    }),
  )
  .add(
    HttpApiEndpoint.delete("secret.experimentalRemoveByName", "/api/experimental/secret", {
      query: Schema.Struct({
        name: EnvSecret.Name,
        scope: EnvSecret.Scope,
        projectID: Schema.optional(Schema.String),
      }),
      success: HttpApiSchema.NoContent,
      error: InvalidRequestError,
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "experimental.secret.remove",
        summary: "Remove environment secret",
        description: "Delete a stored environment secret by name and scope.",
      }),
    ),
  )
  .annotateMerge(
    OpenApi.annotations({
      title: "secrets",
      description: "Encrypted environment secret vault.",
    }),
  )
