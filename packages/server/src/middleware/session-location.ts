import { Database } from "@coderrupee/core/database/database"
import { LocationServiceMap } from "@coderrupee/core/location-services"
import { Location } from "@coderrupee/core/location"
import { AbsolutePath } from "@coderrupee/core/schema"
import { SessionV2 } from "@coderrupee/core/session"
import { SessionTable } from "@coderrupee/core/session/sql"
import { WorkspaceV2 } from "@coderrupee/core/workspace"
import { eq } from "drizzle-orm"
import { Effect, Layer, Schema } from "effect"
import { HttpRouter, HttpServerRequest } from "effect/http"
import { HttpApiMiddleware } from "effect/http-api"
import { InvalidRequestError, SessionNotFoundError } from "@coderrupee/protocol/errors"
import type { LocationServices } from "../location"

export class SessionLocationMiddleware extends HttpApiMiddleware.Service<
  SessionLocationMiddleware,
  { provides: LocationServices }
>()("@coderrupee/HttpApiSessionLocation", {
  error: [InvalidRequestError, SessionNotFoundError],
}) {}

const decodeSessionID = Schema.decodeUnknownEffect(SessionV2.ID)

export const sessionLocationLayer = Layer.effect(
  SessionLocationMiddleware,
  Effect.gen(function* () {
    const { db } = yield* Database.Service
    const locations = yield* LocationServiceMap.Service

    return SessionLocationMiddleware.of((effect) =>
      Effect.gen(function* () {
        const route = yield* HttpRouter.RouteContext
        if (route.params.sessionID === "global") {
          const request = yield* HttpServerRequest.HttpServerRequest
          const query = new URL(request.url, "http://localhost").searchParams
          const workspaceID = query.get("location[workspace]") || request.headers["x-opencode-workspace"]
          const raw =
            query.get("location[directory]") ||
            request.headers["x-opencode-directory"] ||
            request.headers["x-coderrupee-directory"] ||
            process.cwd()
          let directory = raw
          try {
            directory = decodeURIComponent(raw)
          } catch {}
          return yield* effect.pipe(
            Effect.provide(
              locations.get(
                Location.Ref.make({
                  directory: AbsolutePath.make(directory),
                  workspaceID: workspaceID ? WorkspaceV2.ID.make(workspaceID) : undefined,
                }),
              ),
            ),
          )
        }
        const sessionID = yield* decodeSessionID(route.params.sessionID).pipe(
          Effect.mapError(
            () =>
              new InvalidRequestError({
                message: "Invalid session ID",
                field: "sessionID",
              }),
          ),
        )
        const row = yield* db
          .select({ directory: SessionTable.directory, workspaceID: SessionTable.workspace_id })
          .from(SessionTable)
          .where(eq(SessionTable.id, sessionID))
          .get()
          .pipe(Effect.orDie)
        if (!row)
          return yield* new SessionNotFoundError({
            sessionID,
            message: `Session not found: ${sessionID}`,
          })

        return yield* effect.pipe(
          Effect.provide(
            locations.get(
              Location.Ref.make({
                directory: AbsolutePath.make(row.directory),
                workspaceID: row.workspaceID ? WorkspaceV2.ID.make(row.workspaceID) : undefined,
              }),
            ),
          ),
        )
      }),
    )
  }),
)
