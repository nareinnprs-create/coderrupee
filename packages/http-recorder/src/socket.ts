import { NodeFileSystem } from "@effect/platform-node"
import type { NonEmptyReadonlyArray } from "effect/Array"
import { Deferred, Effect, Exit, FiberSet, Layer, Ref, Scope, Semaphore } from "effect"
import { Socket } from "effect/socket"
import * as CassetteService from "./cassette.js"
import { canonicalizeJson, decodeJson, safeText } from "./matching.js"
import { makeReplayState, resolveAutoMode } from "./recorder.js"
import { make, type Redactor } from "./redactor.js"
import { webSocketInteractions } from "./schema.js"
import type {
  RecorderOptions,
  WebSocketEvent,
  WebSocketInteraction,
  WebSocketRecorderOptions,
  WebSocketRequest,
} from "./types.js"

interface ActiveReplay {
  readonly interaction: WebSocketInteraction
  readonly progress: Ref.Ref<{ readonly position: number; readonly changed: Deferred.Deferred<void> }>
  readonly writeLock: Semaphore.Semaphore
  readonly closed: Ref.Ref<boolean>
}

interface ActiveRecording {
  readonly events: Array<WebSocketEvent>
  readonly eventLock: Semaphore.Semaphore
  readonly accepting: Ref.Ref<boolean>
  opened: boolean
  valid: boolean
}

type Frame = string | Uint8Array

const encodeEvent = (direction: "client" | "server", message: Frame): WebSocketEvent =>
  typeof message === "string"
    ? { direction, kind: "text", body: message }
    : { direction, kind: "binary", body: Buffer.from(message).toString("base64"), bodyEncoding: "base64" }

const decodeEvent = (event: WebSocketEvent): Frame =>
  event.kind === "text" ? event.body : new Uint8Array(Buffer.from(event.body, "base64"))

const redactEvent = (event: WebSocketEvent, redactor: Redactor): WebSocketEvent => {
  if (event.kind === "binary") return event
  const body =
    event.direction === "client"
      ? redactor.request({ method: "WEBSOCKET", url: "", headers: {}, body: event.body }).body
      : redactor.response({ status: 101, headers: {}, body: event.body }).body
  return { ...event, body }
}

const comparable = (event: WebSocketEvent, asJson: boolean) => {
  if (!asJson || event.kind === "binary") return JSON.stringify(canonicalizeJson(event))
  const decoded = decodeJson(event.body)
  return JSON.stringify(
    canonicalizeJson({
      ...event,
      body: decoded._tag === "None" ? event.body : canonicalizeJson(decoded.value),
    }),
  )
}

const assertEvent = (actual: WebSocketEvent, expected: WebSocketEvent | undefined, index: number, asJson: boolean) =>
  Effect.sync(() => {
    if (expected && comparable(actual, asJson) === comparable(expected, asJson)) return
    throw new Error(`WebSocket event ${index + 1}: expected ${safeText(expected)}, received ${safeText(actual)}`)
  })

const openSnapshot = (request: WebSocketRequest, redactor: Redactor) => {
  const snapshot = redactor.request({ method: "GET", url: request.url, headers: request.headers ?? {}, body: "" })
  return { url: snapshot.url, headers: snapshot.headers }
}

const makeRecordingSocket = (
  upstream: Socket.Socket,
  cassette: CassetteService.Interface,
  name: string,
  request: WebSocketRequest,
  options: WebSocketRecorderOptions,
  redactor: Redactor,
) =>
  Effect.gen(function* () {
    const active = yield* Ref.make<ActiveRecording | undefined>(undefined)
    const writeLock = yield* Semaphore.make(1)

    return Socket.make({
      reader: Effect.gen(function* () {
        const upstreamReader = yield* upstream.reader
        const state: ActiveRecording = {
          events: [],
          eventLock: yield* Semaphore.make(1),
          accepting: yield* Ref.make(true),
          opened: true,
          valid: true,
        }
        const occupied = yield* Ref.modify(active, (current) => [current !== undefined, current ?? state])
        if (occupied) return yield* Effect.die("Concurrent runs of a recorded WebSocket are not supported")
        yield* Effect.addFinalizer((exit) =>
          writeLock.withPermit(
            state.eventLock.withPermit(
              Effect.gen(function* () {
                yield* Ref.set(state.accepting, false)
                yield* Ref.set(active, undefined)
                if (!Exit.isSuccess(exit) || !state.valid) return
                yield* cassette
                  .append(
                    name,
                    {
                      transport: "websocket",
                      open: openSnapshot(request, redactor),
                      events: [...state.events],
                    },
                    options.metadata,
                  )
                  .pipe(Effect.orDie)
              }),
            ),
          ),
        )
        return {
          pull: upstreamReader.pull.pipe(
            Effect.map((batch) => {
              for (const message of batch) {
                if (!Ref.getUnsafe(state.accepting)) throw new Error("WebSocket received a frame after closing")
                state.events.push(redactEvent(encodeEvent("server", message), redactor))
              }
              return batch
            }),
          ),
          upgrade: upstreamReader.upgrade,
        }
      }),
      writer: upstream.writer.pipe(
        Effect.map((writer) => {
          const write = (message: Uint8Array | string | Socket.CloseEvent) =>
            writeLock.withPermit(
              Effect.gen(function* () {
                if (Socket.isCloseEvent(message)) return yield* writer.write(message)
                const state = yield* Ref.get(active)
                if (!state || !(yield* Ref.get(state.accepting)))
                  return yield* Effect.die("WebSocket writer used without an active socket run")
                const event = redactEvent(encodeEvent("client", message), redactor)
                yield* state.eventLock.withPermit(Effect.sync(() => state.events.push(event)))
                return yield* writer.write(message).pipe(Effect.onError(() => Effect.sync(() => (state.valid = false))))
              }),
            )
          return {
            write,
            writeAll: (chunks: NonEmptyReadonlyArray<Uint8Array | string>) => Effect.forEach(write, { discard: true })(chunks),
          }
        }),
      ),
    })
  })

const makeReplaySocket = (
  cassette: CassetteService.Interface,
  name: string,
  request: WebSocketRequest,
  options: WebSocketRecorderOptions,
  redactor: Redactor,
): Effect.Effect<Socket.Socket, never, Scope.Scope> =>
  Effect.gen(function* () {
    const replay = yield* makeReplayState(cassette, name, webSocketInteractions)
    const active = yield* Ref.make<ActiveReplay | undefined>(undefined)

    return Socket.make({
      reader: Effect.gen(function* () {
        const claimed = yield* replay
          .claim((interaction, index) =>
            Effect.sync(() => {
              const incoming = openSnapshot(request, redactor)
              if (
                interaction &&
                JSON.stringify(canonicalizeJson(incoming)) === JSON.stringify(canonicalizeJson(interaction.open))
              )
                return
              throw new Error(
                `WebSocket open ${index + 1}: expected ${safeText(interaction?.open)}, received ${safeText(incoming)}`,
              )
            }),
          )
          .pipe(Effect.orDie)
        const progress = yield* Ref.make({ position: 0, changed: yield* Deferred.make<void>() })
        const writeLock = yield* Semaphore.make(1)
        const state = {
          interaction: claimed.interaction,
          progress,
          writeLock,
          closed: yield* Ref.make(false),
        }
        const occupied = yield* Ref.modify(active, (current) => [current !== undefined, current ?? state])
        if (occupied) return yield* Effect.die("Concurrent runs of a replayed WebSocket are not supported")
        yield* Effect.addFinalizer(() => Ref.set(active, undefined))
        return {
          pull: Effect.gen(function* () {
            while (true) {
              const current = yield* Ref.get(state.progress)
              const event = state.interaction.events[current.position]
              // Cassette exhausted: closing the synthesized connection ends the run.
              if (!event) return yield* Effect.fail(new Socket.SocketError({ reason: new Socket.SocketCloseError({ code: 1000 }) }))
              if (yield* Ref.get(state.closed))
                return yield* Effect.die(
                  new Error(
                    `WebSocket closed with unconsumed events: used ${current.position} of ${state.interaction.events.length}`,
                  ),
                )
              if (event.direction === "server") {
                yield* Ref.set(state.progress, {
                  position: current.position + 1,
                  changed: yield* Deferred.make<void>(),
                })
                return [decodeEvent(event)]
              }
              yield* Deferred.await(current.changed)
            }
          }),
          upgrade: () => Effect.die(new Error("WebSocket replay does not support TLS upgrade")),
        }
      }),
      writer: Effect.sync(() => {
        const write = (message: Uint8Array | string | Socket.CloseEvent) =>
          Ref.get(active).pipe(
            Effect.flatMap((state) =>
              state
                ? state.writeLock.withPermit(
                    Effect.gen(function* () {
                      const current = yield* Ref.get(state.progress)
                      if (Socket.isCloseEvent(message)) {
                        yield* Ref.set(state.closed, true)
                        yield* Deferred.succeed(current.changed, undefined)
                        if (current.position === state.interaction.events.length) return
                        return yield* Effect.die(
                          new Error(
                            `WebSocket closed with unconsumed events: used ${current.position} of ${state.interaction.events.length}`,
                          ),
                        )
                      }
                      const actual = redactEvent(encodeEvent("client", message), redactor)
                      yield* assertEvent(
                        actual,
                        state.interaction.events[current.position],
                        current.position,
                        options.compareClientMessagesAsJson === true,
                      )
                      yield* Ref.set(state.progress, {
                        position: current.position + 1,
                        changed: yield* Deferred.make<void>(),
                      })
                      yield* Deferred.succeed(current.changed, undefined)
                    }),
                  )
                : Effect.die("WebSocket writer used without an active socket run"),
            ),
          )
        return {
          write,
          writeAll: (chunks: NonEmptyReadonlyArray<Uint8Array | string>) => Effect.forEach(write, { discard: true })(chunks),
        }
      }),
    })
  })

type WebSocketListener = (event: Socket.WebSocketEvent) => void
type WebSocketEventType = "open" | "message" | "error" | "close"
type ReplayWebSocketEvent = Socket.WebSocketEvent & { readonly error?: unknown; readonly message?: string }

const makeReplayWebSocketConstructor = (
  cassette: CassetteService.Interface,
  name: string,
  redactor: Redactor,
): Effect.Effect<Socket.WebSocketConstructor["Service"], never, Scope.Scope> =>
  Effect.gen(function* () {
    const replay = yield* makeReplayState(cassette, name, webSocketInteractions)
    return (url) => {
      const listeners = new Map<WebSocketEventType, Array<{ listener: WebSocketListener; once: boolean }>>()
      const removeEventListener = (type: WebSocketEventType, listener: WebSocketListener) => {
        listeners.set(
          type,
          (listeners.get(type) ?? []).filter((entry) => entry.listener !== listener),
        )
      }
      const dispatch = (type: WebSocketEventType, event: Omit<ReplayWebSocketEvent, "type">) => {
        for (const entry of [...(listeners.get(type) ?? [])]) {
          if (entry.once) removeEventListener(type, entry.listener)
          entry.listener({ type, ...event })
        }
      }
      const request = redactor.request({ method: "WEBSOCKET", url, headers: {}, body: "" })
      let readyState = 0
      let interaction: WebSocketInteraction | undefined
      let position = 0
      let finished = false
      let closeRequested = false
      let operations = Promise.resolve()
      const fail = (error: unknown) => {
        if (finished) return
        finished = true
        readyState = 3
        dispatch("error", { error, message: error instanceof Error ? error.message : String(error) })
      }
      const finish = () => {
        if (finished || !interaction || position !== interaction.events.length) return
        finished = true
        readyState = 3
        dispatch("close", { code: 1000, reason: "" })
      }
      const drive = () => {
        if (!interaction || finished) return
        while (interaction.events[position]?.direction === "server") {
          const event = interaction.events[position++]
          if (!event) break
          dispatch("message", { data: decodeEvent(event) })
        }
        if (position === interaction.events.length) setTimeout(finish, 0)
      }
      Effect.runPromise(
        replay
          .claim((recorded, index) =>
            Effect.sync(() => {
              if (!recorded) throw new Error(`Missing recorded WebSocket connection ${index + 1}`)
              if (recorded.open.url !== request.url)
                throw new Error(
                  `WebSocket connection ${index + 1}: expected URL ${safeText(recorded.open.url)}, received ${safeText(request.url)}`,
                )
            }),
          )
          .pipe(Effect.orDie),
      ).then((claimed) => {
        if (closeRequested) return fail(new Error("WebSocket closed before it opened"))
        interaction = claimed.interaction
        readyState = 1
        dispatch("open", {})
        drive()
      }, fail)

      return {
        get readyState() {
          return readyState
        },
        addEventListener: (
          type: WebSocketEventType,
          listener: WebSocketListener,
          options?: { readonly once?: boolean },
        ) => {
          listeners.set(type, [...(listeners.get(type) ?? []), { listener, once: options?.once === true }])
        },
        removeEventListener,
        send: (data) => {
          if (!interaction || readyState !== 1 || closeRequested) throw new Error("WebSocket is not open")
          const frame: Frame = typeof data === "string" ? data : new Uint8Array(data)
          operations = operations.then(() => {
            try {
              if (!interaction) return
              const actual = redactEvent(encodeEvent("client", frame), redactor)
              Effect.runSync(assertEvent(actual, interaction.events[position], position, true))
              position += 1
              drive()
            } catch (error) {
              fail(error)
            }
          })
        },
        close: () => {
          if (closeRequested || readyState === 3) return
          closeRequested = true
          readyState = 2
          operations = operations.then(() => {
            if (!interaction) return
            if (position !== interaction.events.length)
              return fail(
                new Error(`WebSocket closed with unconsumed events: used ${position} of ${interaction.events.length}`),
              )
            finish()
          })
        },
      }
    }
  })

export const webSocketConstructorLayer = (
  name: string,
  options: WebSocketRecorderOptions = {},
): Layer.Layer<Socket.WebSocketConstructor> =>
  Layer.effect(
    Socket.WebSocketConstructor,
    Effect.gen(function* () {
      const cassette = yield* CassetteService.Service
      const redactor = make(options.redact)
      return yield* makeReplayWebSocketConstructor(cassette, name, redactor)
    }),
  ).pipe(
    Layer.provide(CassetteService.fileSystem({ directory: options.directory })),
    Layer.provide(NodeFileSystem.layer),
  )

const recordingLayer = (
  name: string,
  request: WebSocketRequest,
  options: WebSocketRecorderOptions,
  forcedMode?: "record" | "replay",
): Layer.Layer<Socket.Socket, never, Socket.Socket | CassetteService.Service> =>
  Layer.effect(
    Socket.Socket,
    Effect.gen(function* () {
      const upstream = yield* Socket.Socket
      const cassette = yield* CassetteService.Service
      const redactor = make(options.redact)
      if ((forcedMode ?? (yield* resolveAutoMode(cassette, name))) === "record")
        return yield* makeRecordingSocket(upstream, cassette, name, request, options, redactor)
      return yield* makeReplaySocket(cassette, name, request, options, redactor)
    }),
  )

/**
 * Wraps a provided `Socket.Socket` with cassette recording and replay.
 *
 * Supply the ordinary URL-bound Effect socket layer beneath this decorator.
 * The cassette name identifies the connection; recorder configuration does not
 * duplicate the transport URL.
 */
export const socket = (name: string, options: RecorderOptions = {}): Layer.Layer<Socket.Socket, never, Socket.Socket> =>
  provideCassette(recordingLayer(name, { url: "" }, { ...options, compareClientMessagesAsJson: true }), options)

/** @internal */
export const socketLayer = (
  name: string,
  request: WebSocketRequest,
  options: WebSocketRecorderOptions & { readonly mode: "record" | "replay" },
): Layer.Layer<Socket.Socket, never, Socket.Socket> =>
  provideCassette(recordingLayer(name, request, options, options.mode), options)

const provideCassette = (
  layer: Layer.Layer<Socket.Socket, never, Socket.Socket | CassetteService.Service>,
  options: WebSocketRecorderOptions,
) =>
  layer.pipe(
    Layer.provide(CassetteService.fileSystem({ directory: options.directory })),
    Layer.provide(NodeFileSystem.layer),
  )
