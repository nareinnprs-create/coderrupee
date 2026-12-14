import { PersistentPty } from "@coderrupee/schema/persistent-pty"
import { Pty } from "@coderrupee/schema/pty"
import { PtyTicket } from "@coderrupee/schema/pty-ticket"
import { Session } from "@coderrupee/schema/session"
import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema, OpenApi } from "effect/http-api"
import { InvalidRequestError, ServiceUnavailableError } from "../errors"

const sessionRoot = "/api/experimental/session/:sessionID/terminal"
const root = "/api/experimental/persistent-pty"

const CreatePayload = Schema.Struct({
  command: Schema.String.pipe(Schema.optional),
  args: Schema.Array(Schema.String).pipe(Schema.optional),
  cwd: Schema.String.pipe(Schema.optional),
  title: Schema.String.pipe(Schema.optional),
  env: Schema.Record(Schema.String, Schema.String).pipe(Schema.optional),
  size: Schema.Struct({ cols: Schema.Int, rows: Schema.Int }).pipe(Schema.optional),
})

export const PersistentPtySessionGroup = HttpApiGroup.make("server.persistentPty.session")
  .add(
    HttpApiEndpoint.get("persistentPty.list", sessionRoot, {
      params: { sessionID: Session.ID },
      success: Schema.Struct({ data: Schema.Array(PersistentPty.Info) }),
      error: [InvalidRequestError],
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "v2.persistentPty.list",
        summary: "List session terminals",
        description: "Persistent terminals belonging to the session.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("persistentPty.create", sessionRoot, {
      params: { sessionID: Session.ID },
      payload: CreatePayload,
      success: Schema.Struct({ data: PersistentPty.Info }),
      error: [InvalidRequestError],
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "v2.persistentPty.create",
        summary: "Create session terminal",
        description: "Start a persistent terminal for the session.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get("persistentPty.read", `${sessionRoot}/read`, {
      params: { sessionID: Session.ID },
      query: Schema.Struct({ lines: Schema.NumberFromString.pipe(Schema.optional) }),
      success: Schema.Struct({ data: Schema.NullOr(PersistentPty.ReadResult) }),
      error: [InvalidRequestError],
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "v2.persistentPty.read",
        summary: "Read session terminal",
        description: "Plain text of the session's most recent terminal.",
      }),
    ),
  )
  .annotateMerge(OpenApi.annotations({ title: "session terminals", description: "Persistent terminals per session." }))

export const PersistentPtyGroup = HttpApiGroup.make("server.persistentPty")
  .add(
    HttpApiEndpoint.get("persistentPty.get", `${root}/:ptyID`, {
      params: { ptyID: Pty.ID },
      success: Schema.Struct({ data: PersistentPty.Info }),
      error: [InvalidRequestError],
    }),
  )
  .add(
    HttpApiEndpoint.put("persistentPty.update", `${root}/:ptyID`, {
      params: { ptyID: Pty.ID },
      payload: PersistentPty.UpdateInput,
      success: Schema.Struct({ data: PersistentPty.Info }),
      error: [InvalidRequestError],
    }),
  )
  .add(
    HttpApiEndpoint.delete("persistentPty.remove", `${root}/:ptyID`, {
      params: { ptyID: Pty.ID },
      success: HttpApiSchema.NoContent,
      error: [InvalidRequestError],
    }),
  )
  .add(
    HttpApiEndpoint.get("persistentPty.snapshot", `${root}/:ptyID/snapshot`, {
      params: { ptyID: Pty.ID },
      success: Schema.Struct({ data: PersistentPty.Snapshot }),
      error: [InvalidRequestError],
    }),
  )
  .add(
    HttpApiEndpoint.post("persistentPty.connectToken", `${root}/:ptyID/connect-token`, {
      params: { ptyID: Pty.ID },
      success: Schema.Struct({ data: PtyTicket.ConnectToken }),
      error: [ServiceUnavailableError],
    }),
  )
  .add(
    HttpApiEndpoint.post("persistentPty.shutdown", `${root}/shutdown`, {
      success: HttpApiSchema.NoContent,
    }),
  )
  .add(
    HttpApiEndpoint.post("persistentPty.handoff", `${root}/handoff`, {
      success: Schema.Struct({ handoff: Schema.NullOr(PersistentPty.Handoff) }),
      error: [ServiceUnavailableError],
    }),
  )
  .annotateMerge(OpenApi.annotations({ title: "persistent terminals", description: "Persistent terminal routes." }))
