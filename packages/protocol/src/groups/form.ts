import { Location } from "@coderrupee/schema/location"
import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, HttpApiMiddleware, HttpApiSchema, OpenApi } from "effect/http-api"
import { FormNotFoundError } from "../errors.js"
import { Authorization } from "../middleware/authorization"
import { LocationQuery, locationQueryOpenApi } from "./location"

const FormOption = Schema.Struct({
  value: Schema.String,
  label: Schema.String,
  description: Schema.optional(Schema.String),
}).annotate({ identifier: "FormOption" })

const FormStringField = Schema.Struct({
  key: Schema.String,
  title: Schema.optional(Schema.String),
  description: Schema.optional(Schema.String),
  required: Schema.optional(Schema.Boolean),
  type: Schema.Literal("string"),
  format: Schema.optional(Schema.Literals(["email", "uri", "date", "date-time"])),
  minLength: Schema.optional(Schema.Number),
  maxLength: Schema.optional(Schema.Number),
}).annotate({ identifier: "FormStringField" })

const FormMultiselectField = Schema.Struct({
  key: Schema.String,
  title: Schema.optional(Schema.String),
  description: Schema.optional(Schema.String),
  required: Schema.optional(Schema.Boolean),
  type: Schema.Literal("multiselect"),
  options: Schema.Array(FormOption),
  minItems: Schema.optional(Schema.Number),
  maxItems: Schema.optional(Schema.Number),
}).annotate({ identifier: "FormMultiselectField" })

const FormField = Schema.Union([FormStringField, FormMultiselectField]).pipe(Schema.toTaggedUnion("type"))

export const FormFields = Schema.NonEmptyArray(FormField).annotate({ identifier: "FormFields" })

export const FormAnswer = Schema.Record(
  Schema.String,
  Schema.Union([Schema.String, Schema.Number, Schema.Boolean, Schema.Array(Schema.String)]),
).annotate({ identifier: "FormAnswer" })

export const FormState = Schema.Union([
  Schema.Struct({ status: Schema.Literal("pending") }),
  Schema.Struct({ status: Schema.Literal("answered"), answer: FormAnswer }),
  Schema.Struct({ status: Schema.Literal("cancelled"), message: Schema.optional(Schema.String) }),
]).annotate({ identifier: "FormState" })

export const FormDetail = Schema.Struct({
  id: Schema.String,
  sessionID: Schema.String,
  title: Schema.String,
  metadata: Schema.optional(Schema.Record(Schema.String, Schema.Unknown)),
  fields: FormFields,
  state: FormState,
}).annotate({ identifier: "FormDetail" })

export const FormReplyInput = Schema.Struct({
  answer: FormAnswer,
}).annotate({ identifier: "FormReplyInput" })

export type FormDetail = typeof FormDetail.Type
export type FormState = typeof FormState.Type

// The renderer asks for "forms"; the engine calls the same feature "questions". These routes
// project the question service onto the form contract the app's client already speaks.
export const makeFormGroup = (locationMiddleware: HttpApiMiddleware.AnyId | any) =>
  HttpApiGroup.make("server.form")
  .add(
    HttpApiEndpoint.get("form.list", "/api/form", {
      query: LocationQuery,
      success: Schema.Struct({ location: Location.Info, data: Schema.Array(FormDetail) }),
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "v2.form.list",
          summary: "List pending forms",
          description: "Structured questions waiting for an answer outside a session (global elicitations).",
        }),
      ),
  )
  .add(
    HttpApiEndpoint.get("session.form.list", "/api/session/:sessionID/form", {
      params: Schema.Struct({ sessionID: Schema.String }),
      success: Schema.Array(FormDetail),
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "v2.session.form.list",
        summary: "List session forms",
        description: "Structured questions waiting for an answer in this session.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("session.form.reply", "/api/session/:sessionID/form/:formID/reply", {
      params: Schema.Struct({ sessionID: Schema.String, formID: Schema.String }),
      payload: FormReplyInput,
      success: HttpApiSchema.NoContent,
      error: FormNotFoundError,
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "v2.session.form.reply",
        summary: "Answer a form",
        description: "Submit answers to a pending structured question.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.delete("session.form.cancel", "/api/session/:sessionID/form/:formID", {
      params: Schema.Struct({ sessionID: Schema.String, formID: Schema.String }),
      success: HttpApiSchema.NoContent,
      error: FormNotFoundError,
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "v2.session.form.cancel",
        summary: "Cancel a form",
        description: "Dismiss a pending structured question.",
      }),
    ),
  )
  // Groups added after makeApi() do not inherit the API-level middleware.
  .middleware(Authorization)
  .middleware(locationMiddleware)
