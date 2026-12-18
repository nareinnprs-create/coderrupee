import { PersistentPty } from "@coderrupee/schema/persistent-pty"
import { Pty } from "@coderrupee/schema/pty"
import { PtyTicket } from "@coderrupee/schema/pty-ticket"
import { Session } from "@coderrupee/schema/session"
import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema, OpenApi } from "effect/http-api"
import { FileNotFoundError, ForbiddenError, InvalidRequestError, PtyNotFoundError, ServiceUnavailableError } from "../errors"

const sessionRoot = "/api/experimental/session/:sessionID/terminal"
const root = "/api/experimental/persistent-pty"

export const PERSISTENT_PTY_CONNECT_TOKEN_HEADER = "x-opencode-ticket"
export const PERSISTENT_PTY_CONNECT_PATH = `${root}/:ptyID/connect`

const PERSISTENT_PTY_CONNECT_URL = /^\/api\/experimental\/persistent-pty\/[^/]+\/connect$/

export function hasPersistentPtyConnectTicketURL(url: URL) {
  return PERSISTENT_PTY_CONNECT_URL.test(url.pathname) && !!url.searchParams.get("ticket")
}

const MediaHash = Schema.String.check(Schema.isPattern(/^[0-9a-f]{64}$/u)).annotate({
  identifier: "MediaHash",
})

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
      headers: Schema.Struct({ [PERSISTENT_PTY_CONNECT_TOKEN_HEADER]: Schema.optional(Schema.String) }),
      success: Schema.Struct({ data: PtyTicket.ConnectToken }),
      error: [ForbiddenError, PtyNotFoundError, ServiceUnavailableError],
    }),
  )
  .add(
    HttpApiEndpoint.get("persistentPty.connect", PERSISTENT_PTY_CONNECT_PATH, {
      params: { ptyID: Pty.ID },
      success: Schema.Boolean,
      error: [ForbiddenError, PtyNotFoundError, ServiceUnavailableError],
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "experimental.persistentPty.connect",
        summary: "Connect to a persistent PTY",
        description: "Stream persistent PTY output through the CoderRupee server.",
        transform: (operation) => ({
          ...operation,
          "x-websocket": true,
          parameters: [
            ...(operation.parameters ?? []),
            ...["cursor", "role", "attachment_id", "takeover", "input_protocol", "ticket"].map((name) => ({
              in: "query",
              name,
              schema: { type: "string" },
            })),
          ],
        }),
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get("media.blob", "/api/experimental/media/:hash", {
      params: { hash: MediaHash },
      success: Schema.Uint8Array.pipe(HttpApiSchema.asUint8Array()),
      error: [FileNotFoundError, InvalidRequestError],
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "experimental.media.get",
        summary: "Read media blob",
        description:
          "Read a content-addressed media blob by SHA-256 hash with immutable Cache-Control, ETag, and 304 Not Modified support.",
      }),
    ),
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

