import type { NonEmptyReadonlyArray } from "effect/Array"
import { Effect, FiberSet } from "effect"
import type { Socket } from "effect/socket"

type RawHandler<E, R> = (message: string | Uint8Array) => Effect.Effect<unknown, E, R> | void

/**
 * 4.1.0 removed `Socket.runRaw`; this helper restores its read-loop shape on top
 * of the reader/writer interface: run `onOpen`, then pull batches and dispatch
 * each frame to `handler` concurrently. When the socket closes (pull fails with
 * a `SocketError`), `onClose` receives it; without `onClose` the close error is
 * re-raised, matching beta.83's failure-on-close behavior.
 */
export const runRawFrames = <E, R>(
  socket: Socket.Socket,
  handler: RawHandler<E, R>,
  options?: {
    readonly onOpen?: Effect.Effect<void> | undefined
    readonly onClose?: ((error: Socket.SocketError) => Effect.Effect<unknown, E, R> | void) | undefined
  },
): Effect.Effect<void, E | Socket.SocketError, R> =>
  Effect.scoped(
    Effect.gen(function* () {
      const reader = yield* socket.reader
      if (options?.onOpen) yield* options.onOpen

      const handlers = yield* FiberSet.make<unknown, E>()
      const run = yield* FiberSet.runtime(handlers)<R>()
      const dispatch = (frame: string | Uint8Array) => {
        const result = handler(frame)
        if (Effect.isEffect(result)) run(result)
      }

      const pump = Effect.gen(function* () {
        while (true) {
          const batch = yield* reader.pull
          for (const frame of batch) dispatch(frame)
        }
      })

      yield* pump
        .pipe(
          Effect.catch((close: Socket.SocketError): Effect.Effect<void, E | Socket.SocketError, R> => {
            const handled = options?.onClose?.(close)
            return Effect.isEffect(handled) ? Effect.asVoid(handled) : Effect.fail(close)
          }),
          Effect.raceFirst(FiberSet.join(handlers)),
        )
      yield* FiberSet.awaitEmpty(handlers).pipe(Effect.raceFirst(FiberSet.join(handlers)))
    }),
  )
