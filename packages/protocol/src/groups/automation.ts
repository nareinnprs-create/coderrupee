import { Automation } from "@coderrupee/schema/automation"
import { Schedule } from "@coderrupee/schema/schedule"
import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema, OpenApi } from "effect/http-api"
import { InvalidRequestError, ResourceNotFoundError, ServiceUnavailableError } from "../errors"

const IDParams = { automationID: Schedule.ID }

export const AutomationGroup = HttpApiGroup.make("server.automation")
  .add(
    HttpApiEndpoint.get("automation.list", "/api/automation", {
      query: Schema.Struct({ sessionID: Schema.optional(Schema.String) }),
      success: Schema.Array(Automation.Info),
      error: ServiceUnavailableError,
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "v2.automation.list",
        summary: "List automations",
        description: "List scheduled and event-triggered automations.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("automation.create", "/api/automation", {
      payload: Automation.CreateInput,
      success: Automation.Info,
      error: [InvalidRequestError, ServiceUnavailableError],
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "v2.automation.create",
        summary: "Create automation",
        description: "Create a prompt, shell or Code Mode automation triggered by cron, interval, time or event.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get("automation.get", "/api/automation/:automationID", {
      params: IDParams,
      success: Automation.Info,
      error: [ResourceNotFoundError, ServiceUnavailableError],
    }),
  )
  .add(
    HttpApiEndpoint.patch("automation.update", "/api/automation/:automationID", {
      params: IDParams,
      payload: Automation.UpdateInput,
      success: Automation.Info,
      error: [InvalidRequestError, ResourceNotFoundError, ServiceUnavailableError],
    }),
  )
  .add(
    HttpApiEndpoint.delete("automation.remove", "/api/automation/:automationID", {
      params: IDParams,
      success: HttpApiSchema.NoContent,
      error: [ResourceNotFoundError, ServiceUnavailableError],
    }),
  )
  .add(
    HttpApiEndpoint.post("automation.pause", "/api/automation/:automationID/pause", {
      params: IDParams,
      success: Automation.Info,
      error: [ResourceNotFoundError, ServiceUnavailableError],
    }),
  )
  .add(
    HttpApiEndpoint.post("automation.resume", "/api/automation/:automationID/resume", {
      params: IDParams,
      success: Automation.Info,
      error: [ResourceNotFoundError, ServiceUnavailableError],
    }),
  )
  .add(
    HttpApiEndpoint.post("automation.run", "/api/automation/:automationID/run", {
      params: IDParams,
      success: Automation.Info,
      error: [InvalidRequestError, ResourceNotFoundError, ServiceUnavailableError],
    }),
  )
  .add(
    HttpApiEndpoint.get("automation.experimentalList", "/api/experimental/automation", {
      query: Schema.Struct({ sessionID: Schema.optional(Schema.String) }),
      success: Schema.Array(Automation.Info),
      error: ServiceUnavailableError,
    }),
  )
  .add(
    HttpApiEndpoint.post("automation.experimentalCreate", "/api/experimental/automation", {
      payload: Automation.CreateInput,
      success: Automation.Info,
      error: [InvalidRequestError, ServiceUnavailableError],
    }),
  )
  .add(
    HttpApiEndpoint.get("automation.experimentalGet", "/api/experimental/automation/:automationID", {
      params: IDParams,
      success: Automation.Info,
      error: [ResourceNotFoundError, ServiceUnavailableError],
    }),
  )
  .add(
    HttpApiEndpoint.patch("automation.experimentalUpdate", "/api/experimental/automation/:automationID", {
      params: IDParams,
      payload: Automation.UpdateInput,
      success: Automation.Info,
      error: [InvalidRequestError, ResourceNotFoundError, ServiceUnavailableError],
    }),
  )
  .add(
    HttpApiEndpoint.delete("automation.experimentalRemove", "/api/experimental/automation/:automationID", {
      params: IDParams,
      success: HttpApiSchema.NoContent,
      error: [ResourceNotFoundError, ServiceUnavailableError],
    }),
  )
  .add(
    HttpApiEndpoint.post("automation.experimentalPause", "/api/experimental/automation/:automationID/pause", {
      params: IDParams,
      success: Automation.Info,
      error: [ResourceNotFoundError, ServiceUnavailableError],
    }),
  )
  .add(
    HttpApiEndpoint.post("automation.experimentalResume", "/api/experimental/automation/:automationID/resume", {
      params: IDParams,
      success: Automation.Info,
      error: [ResourceNotFoundError, ServiceUnavailableError],
    }),
  )
  .add(
    HttpApiEndpoint.post("automation.experimentalRun", "/api/experimental/automation/:automationID/run", {
      params: IDParams,
      success: Automation.Info,
      error: [InvalidRequestError, ResourceNotFoundError, ServiceUnavailableError],
    }),
  )
  .annotateMerge(
    OpenApi.annotations({
      title: "automations",
      description: "Automation triggers and actions.",
    }),
  )

