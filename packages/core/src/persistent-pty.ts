export * as PersistentPty from "./persistent-pty"

import { Context, Effect, Layer, Schema } from "effect"
import { Location } from "./location"
import { LocationServiceMap } from "./location-service-map"
import { Pty } from "./pty"
import { PtyID } from "./pty/schema"
import { PersistentPty as PersistentPtySchema } from "@coderrupee/schema/persistent-pty"
import { SessionSchema } from "./session/schema"
import { EventV2 } from "./event"
import { makeGlobalNode } from "./effect/app-node"

export const Info = PersistentPtySchema.Info
export type Info = PersistentPtySchema.Info
export const CreateInput = PersistentPtySchema.CreateInput
export type CreateInput = PersistentPtySchema.CreateInput
export const UpdateInput = PersistentPtySchema.UpdateInput
export type UpdateInput = PersistentPtySchema.UpdateInput
export const Snapshot = PersistentPtySchema.Snapshot
export type Snapshot = PersistentPtySchema.Snapshot
export const ReadResult = PersistentPtySchema.ReadResult
export type ReadResult = PersistentPtySchema.ReadResult
export const Event = PersistentPtySchema.Event

export class NotFoundError extends Schema.TaggedError<NotFoundError>()("PersistentPty.NotFoundError", {
  ptyID: PtyID,
}) {}

type Meta = {
  readonly sessionID: SessionSchema.ID
  readonly location: Location.Ref
  size: { cols: number; rows: number }
  userTitle: string | null
}

export interface Interface {
  readonly list: (input: { sessionID: SessionSchema.ID; location: Location.Ref }) => Effect.Effect<Info[]>
  readonly create: (input: {
    sessionID: SessionSchema.ID
    location: Location.Ref
    command?: string
    args?: readonly string[]
    cwd?: string
    title?: string
    env?: Record<string, string>
    size?: { cols: number; rows: number }
  }) => Effect.Effect<Info>
  readonly get: (ptyID: PtyID) => Effect.Effect<Info, NotFoundError>
  readonly update: (ptyID: PtyID, input: UpdateInput) => Effect.Effect<Info, NotFoundError>
  readonly remove: (ptyID: PtyID) => Effect.Effect<void, NotFoundError>
  readonly snapshot: (ptyID: PtyID) => Effect.Effect<Snapshot, NotFoundError>
  readonly read: (input: {
    sessionID: SessionSchema.ID
    location: Location.Ref
    lines?: number
  }) => Effect.Effect<ReadResult | null>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/v2/PersistentPty") {}

const ANSI = /\u001b\[[0-9;?]*[a-zA-Z]/g
const plain = (text: string) => text.replace(ANSI, "").replace(/\r/g, "")
const decodeInfo = Schema.decodeUnknownSync(Info)

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const locations = yield* LocationServiceMap.Service
    const events = yield* EventV2.Service
    const meta = new Map<PtyID, Meta>()

    const ptyAt = (ref: Location.Ref) =>
      Effect.gen(function* () {
        return yield* Pty.Service
      }).pipe(Effect.provide(locations.get(ref)))


    const info = (ptyID: PtyID) =>
      Effect.gen(function* () {
        const entry = meta.get(ptyID)
        if (!entry) return yield* new NotFoundError({ ptyID })
        const pty = yield* ptyAt(entry.location)
        const base = yield* pty.get(ptyID).pipe(Effect.orDie)
        const output = yield* pty.output(ptyID).pipe(Effect.orDie)
        return decodeInfo({
          ...base,
          sessionID: entry.sessionID,
          userTitle: entry.userTitle,
          foregroundProcess: null,
          size: entry.size,
          output: { head: output.head, tail: output.tail },
        })
      })

    const list = Effect.fn("PersistentPty.list")(function* (input: {
      sessionID: SessionSchema.ID
      location: Location.Ref
    }) {
      const pty = yield* ptyAt(input.location)
      const infos = yield* pty.list()
      return yield* Effect.forEach(
        infos.filter((item) => meta.get(item.id)?.sessionID === input.sessionID),
        (item) => info(item.id).pipe(Effect.orDie),
      )
    })

    const create = Effect.fn("PersistentPty.create")(function* (input: {
      sessionID: SessionSchema.ID
      location: Location.Ref
      command?: string
      args?: readonly string[]
      cwd?: string
      title?: string
      env?: Record<string, string>
      size?: { cols: number; rows: number }
    }) {
      const pty = yield* ptyAt(input.location)
      const created = yield* pty.create({
        command: input.command,
        args: input.args ? [...input.args] : undefined,
        cwd: input.cwd,
        title: input.title,
        env: input.env,
      })
      meta.set(created.id, {
        sessionID: input.sessionID,
        location: input.location,
        size: input.size ?? { cols: 80, rows: 24 },
        userTitle: null,
      })
      const terminal = yield* info(created.id).pipe(Effect.orDie)
      yield* events.publish(Event.Added, { sessionID: input.sessionID, terminal })
      return terminal
    })

    const update = Effect.fn("PersistentPty.update")(function* (ptyID: PtyID, input: UpdateInput) {
      const entry = meta.get(ptyID)
      if (!entry) return yield* new NotFoundError({ ptyID })
      const pty = yield* ptyAt(entry.location)
      yield* pty.update(ptyID, {
        title: input.title ?? undefined,
        size: input.size,
      }).pipe(Effect.orDie)
      if (input.title !== undefined) entry.userTitle = input.title
      if (input.size) entry.size = input.size
      const terminal = yield* info(ptyID).pipe(Effect.orDie)
      yield* events.publish(Event.Updated, { sessionID: entry.sessionID, terminal })
      return terminal
    })

    const remove = Effect.fn("PersistentPty.remove")(function* (ptyID: PtyID) {
      const entry = meta.get(ptyID)
      if (!entry) return yield* new NotFoundError({ ptyID })
      const pty = yield* ptyAt(entry.location)
      yield* pty.remove(ptyID).pipe(Effect.orDie)
      meta.delete(ptyID)
      yield* events.publish(Event.Removed, { sessionID: entry.sessionID, ptyID })
    })

    const get = Effect.fn("PersistentPty.get")(function* (ptyID: PtyID) {
      return yield* info(ptyID)
    })

    const snapshot = Effect.fn("PersistentPty.snapshot")(function* (ptyID: PtyID) {
      const entry = meta.get(ptyID)
      if (!entry) return yield* new NotFoundError({ ptyID })
      const pty = yield* ptyAt(entry.location)
      const output = yield* pty.output(ptyID).pipe(Effect.orDie)
      const base = yield* info(ptyID).pipe(Effect.orDie)
      return {
        info: base,
        text: plain(output.text),
        checkpoint: new Uint8Array(),
        cursor: { x: 0, y: 0 },
      }
    })

    const read = Effect.fn("PersistentPty.read")(function* (input: {
      sessionID: SessionSchema.ID
      location: Location.Ref
      lines?: number
    }) {
      const terminals = yield* list(input)
      const terminal = terminals.at(-1)
      if (!terminal) return null
      const pty = yield* ptyAt(input.location)
      const output = yield* pty.output(terminal.id).pipe(Effect.orDie)
      const text = plain(output.text).split("\n")
      const limit = input.lines ?? text.length
      return {
        ptyID: terminal.id,
        title: terminal.userTitle ?? terminal.title,
        cwd: terminal.cwd,
        foregroundProcess: null,
        screen: {
          text: text.slice(Math.max(0, text.length - limit)).join("\n"),
          cols: terminal.size.cols,
          rows: terminal.size.rows,
          cursor: { x: 0, y: 0 },
        },
      }
    })

    return Service.of({ list, create, get, update, remove, snapshot, read })
  }),
)

export const node = makeGlobalNode({
  service: Service,
  layer,
  deps: [EventV2.node, LocationServiceMap.node],
})

