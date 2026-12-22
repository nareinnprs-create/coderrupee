import { Database } from "@coderrupee/core/database/database"
import { EventV2 } from "@coderrupee/core/event"
import { SessionV2 } from "@coderrupee/core/session"
import { Event, SessionDurable } from "@coderrupee/core/session/event"
import type { SessionLogItem } from "@coderrupee/protocol/groups/experimental"
import { SessionNotFoundError } from "@coderrupee/protocol/errors"
import { Effect, Stream } from "effect"

export const sessionLog = (input: { sessionID: string; after?: number; follow?: boolean }) =>
  Effect.gen(function* () {
    const session = yield* SessionV2.Service
    yield* session.get(input.sessionID as Parameters<typeof session.get>[0]).pipe(
      Effect.catchTag("Session.NotFoundError", (error) =>
        Effect.fail(
          new SessionNotFoundError({
            sessionID: error.sessionID,
            message: `Session not found: ${error.sessionID}`,
          }),
        ),
      ),
    )
    const database = yield* Database.Service
    const watermark = yield* EventV2.latestSequence(database.db, input.sessionID)
    const page = yield* EventV2.readAggregate(database.db, {
      aggregateID: input.sessionID,
      after: input.after ?? -1,
      limit: 100_000,
      manifest: SessionDurable,
    })
    const replay = page.events.filter((event) => (event.durable?.seq ?? -1) <= watermark)
    const synced: SessionLogItem = {
      type: "log.synced",
      aggregateID: input.sessionID,
      ...(watermark >= 0 ? { seq: Event.Seq.make(watermark) } : {}),
    }
    const live =
      input.follow === false
        ? Stream.empty
        : session
            .events({
              sessionID: input.sessionID as Parameters<typeof session.events>[0]["sessionID"],
              after: watermark,
            })
            .pipe(Stream.filter((event) => (event.durable?.seq ?? -1) > watermark))
    return Stream.concat(
      Stream.fromIterable<SessionLogItem>([...(replay as unknown as SessionLogItem[]), synced]),
      live as unknown as Stream.Stream<SessionLogItem>,
    ) as Stream.Stream<SessionLogItem>
  })
