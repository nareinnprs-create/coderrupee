import { Cause, DateTime, Effect, Layer } from "effect"
import { SessionStatusEvent } from "@coderrupee/schema/session-status-event"
import { LocationServiceMap } from "../../location-service-map"
import { makeGlobalNode } from "../../effect/app-node"
import { EventV2 } from "../../event"
import { SessionRunCoordinator } from "../run-coordinator"
import { SessionRunner } from "../runner"
import { SessionSchema } from "../schema"
import { SessionStore } from "../store"
import { SessionExecution } from "../execution"
import { SessionEvent } from "@coderrupee/schema/session-event"

/** Current-process routing for implicit-local Locations. Future remote placement belongs here. */
const layer = Layer.effect(
  SessionExecution.Service,
  Effect.gen(function* () {
    const store = yield* SessionStore.Service
    const locations = yield* LocationServiceMap.Service
    const events = yield* EventV2.Service
    // A drain is the app's run boundary: it drives the working state and the subagent panels.
    const publishStatus = (sessionID: SessionSchema.ID, status: "busy" | "idle") =>
      events.publish(SessionStatusEvent.Status, { sessionID, status: { type: status } }).pipe(Effect.ignore)
    const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error))
    const coordinator = yield* SessionRunCoordinator.make<SessionSchema.ID, SessionRunner.RunError>({
      drain: Effect.fnUntraced(function* (sessionID: SessionSchema.ID, force) {
        const session = yield* store.get(sessionID)
        if (!session) return yield* Effect.die(`Session not found: ${sessionID}`)
        yield* publishStatus(sessionID, "busy")
        yield* events
          .publish(SessionEvent.Execution.Started, { sessionID, timestamp: yield* DateTime.now })
          .pipe(Effect.ignore)
        return yield* SessionRunner.Service.use((runner) => runner.run({ sessionID, force })).pipe(
          Effect.provide(locations.get(session.location)),
          Effect.tap(() =>
            Effect.gen(function* () {
              yield* events
                .publish(SessionEvent.Execution.Succeeded, { sessionID, timestamp: yield* DateTime.now })
                .pipe(Effect.ignore)
            }),
          ),
          Effect.catchCause((cause) =>
            Effect.gen(function* () {
              if (Cause.hasInterruptsOnly(cause)) {
                yield* events
                  .publish(SessionEvent.Execution.Interrupted, {
                    sessionID,
                    timestamp: yield* DateTime.now,
                    reason: "user",
                  })
                  .pipe(Effect.ignore)
              } else {
                const error = Cause.squash(cause)
                yield* events
                  .publish(SessionEvent.Execution.Failed, {
                    sessionID,
                    timestamp: yield* DateTime.now,
                    error: { type: "unknown", message: errorMessage(error) },
                  })
                  .pipe(Effect.ignore)
              }
              return yield* Effect.failCause(cause)
            }),
          ),
          Effect.ensuring(publishStatus(sessionID, "idle")),
          Effect.tapCause((cause) =>
            Cause.hasInterruptsOnly(cause)
              ? Effect.void
              : Effect.logError("Failed to drain Session", cause).pipe(Effect.annotateLogs({ sessionID })),
          ),
        )
      }),
    })

    return SessionExecution.Service.of({
      active: coordinator.active,
      interrupt: coordinator.interrupt,
      resume: coordinator.run,
      wake: coordinator.wake,
    })
  }),
)

export const node = makeGlobalNode({
  service: SessionExecution.Service,
  layer,
  deps: [EventV2.node, SessionStore.node, LocationServiceMap.node],
})

export * as SessionExecutionLocal from "./local"
