import { PermissionV1 } from "@coderrupee/core/v1/permission"
import { PermissionSaved } from "@coderrupee/core/permission/saved"
import { Permission } from "@/permission"
import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiError, HttpApiGroup, OpenApi } from "effect/unstable/httpapi"
import { PermissionNotFoundError } from "../errors"
import { Authorization } from "../middleware/authorization"
import { InstanceContextMiddleware } from "../middleware/instance-context"
import { WorkspaceRoutingMiddleware, WorkspaceRoutingQuery } from "../middleware/workspace-routing"
import { described } from "./metadata"

const root = "/permission"
const ReplyPayload = Schema.Struct({
  reply: PermissionV1.Reply,
  message: Schema.optional(Schema.String),
})

export const PermissionApi = HttpApi.make("permission")
  .add(
    HttpApiGroup.make("permission")
      .add(
        HttpApiEndpoint.get("list", root, {
          query: WorkspaceRoutingQuery,
          success: described(Schema.Array(PermissionV1.Request), "List of pending permissions"),
        }).annotateMerge(
          OpenApi.annotations({
            identifier: "permission.list",
            summary: "List pending permissions",
            description: "Get all pending permission requests across all sessions.",
          }),
        ),
        HttpApiEndpoint.post("reply", `${root}/:requestID/reply`, {
          params: { requestID: PermissionV1.ID },
          query: WorkspaceRoutingQuery,
          payload: ReplyPayload,
          success: described(Schema.Boolean, "Permission processed successfully"),
          error: [HttpApiError.BadRequest, PermissionNotFoundError],
        }).annotateMerge(
          OpenApi.annotations({
            identifier: "permission.reply",
            summary: "Respond to permission request",
            description: "Approve or deny a permission request from the AI assistant.",
          }),
        ),
        HttpApiEndpoint.get("saved_list", `${root}/saved`, {
          query: WorkspaceRoutingQuery,
          success: described(Schema.Array(PermissionSaved.Info), "List saved permission rules"),
        }).annotateMerge(
          OpenApi.annotations({
            identifier: "permission.saved_list",
            summary: "List saved permission rules",
          }),
        ),
        HttpApiEndpoint.post("saved_add", `${root}/saved`, {
          query: WorkspaceRoutingQuery,
          payload: PermissionSaved.AddInput,
          success: described(Schema.Boolean, "Saved permission rule"),
          error: [HttpApiError.BadRequest],
        }).annotateMerge(
          OpenApi.annotations({
            identifier: "permission.saved_add",
            summary: "Save a permission rule",
          }),
        ),
        HttpApiEndpoint.patch("saved_update", `${root}/saved/:id`, {
          params: { id: PermissionSaved.ID },
          query: WorkspaceRoutingQuery,
          payload: PermissionSaved.UpdateInput,
          success: described(PermissionSaved.Info, "Updated permission rule"),
          error: [HttpApiError.BadRequest, HttpApiError.NotFound, HttpApiError.Conflict],
        }).annotateMerge(
          OpenApi.annotations({
            identifier: "permission.saved_update",
            summary: "Edit a saved permission rule",
          }),
        ),
        HttpApiEndpoint.delete("saved_remove", `${root}/saved/:id`, {
          params: { id: PermissionSaved.ID },
          query: WorkspaceRoutingQuery,
          success: described(Schema.Boolean, "Removed permission rule"),
          error: [HttpApiError.NotFound],
        }).annotateMerge(
          OpenApi.annotations({
            identifier: "permission.saved_remove",
            summary: "Delete a saved permission rule",
          }),
        ),
      )
      .annotateMerge(
        OpenApi.annotations({
          title: "permission",
          description: "Experimental HttpApi permission routes.",
        }),
      )
      .middleware(InstanceContextMiddleware)
      .middleware(WorkspaceRoutingMiddleware)
      .middleware(Authorization),
  )
  .annotateMerge(
    OpenApi.annotations({
      title: "coderrupee experimental HttpApi",
      version: "0.0.1",
      description: "Experimental HttpApi surface for selected instance routes.",
    }),
  )
