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
import { DetachedPty } from "./pty/detached"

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

type AttachmentListener = {
  readonly onEvent: (event: AttachEvent) => void
}

type Meta = {
  readonly sessionID: SessionSchema.ID
  readonly location: Location.Ref
  size: { cols: number; rows: number }
  userTitle: string | null
  controller: string | null
  attachments: Map<string, AttachmentListener>
  detached?: DetachedPty.ServiceRecord
}

export type AttachEvent =
  | { readonly type: "output"; readonly data: Uint8Array }
  | { readonly type: "resized"; readonly cols: number; readonly rows: number; readonly checkpoint: Uint8Array }
  | { readonly type: "controller_changed"; readonly attachmentID: string | null }
  | { readonly type: "exited"; readonly exitCode: number | null }

export type AttachInput = {
  readonly cursor: number
  readonly attachmentID: string
  readonly role?: "controller" | "observer"
  readonly takeover?: boolean
  readonly onEvent: (event: AttachEvent) => void
}

export type Attachment = {
  readonly info: Info
  readonly role: "controller" | "observer"
  readonly replay: Uint8Array
  readonly endOffset: number
  readonly activate: () => void
  readonly detach: () => void
  readonly control: (cols: number, rows: number) => Effect.Effect<void>
  readonly input: (cols: number, rows: number, data: Uint8Array) => Effect.Effect<void>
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
  readonly attach: (
    ptyID: PtyID,
    input: AttachInput,
  ) => Effect.Effect<Attachment, NotFoundError | Pty.ExitedError>
  readonly handoff: () => Effect.Effect<PersistentPtySchema.Handoff | null>
  readonly shutdown: () => Effect.Effect<void>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/v2/PersistentPty") {}

const ANSI = /\u001b\[[0-9;?]*[a-zA-Z]/g
const plain = (text: string) => text.replace(ANSI, "").replace(/\r/g, "")
const decodeInfo = Schema.decodeUnknownSync(Info)
const encodeText = (text: string) => new TextEncoder().encode(text)
const decodeText = (data: Uint8Array) => new TextDecoder().decode(data)

// The fork's terminal engine retains raw PTY output rather than an emulator grid, so snapshot/read expose
// ANSI-stripped replay text and the raw replay as the snapshot checkpoint. Cursor positions are approximated
// from the end of that text; there is no scrollback/screen-grid model to reconstruct exact emulator state.
function cursorAt(text: string, cols: number, rows: number) {
  const lines = plain(text).split("\n")
  const last = lines.at(-1) ?? ""
  return {
    x: Math.min(last.length, Math.max(0, cols - 1)),
    y: Math.max(0, Math.min(lines.length - 1, Math.max(0, rows - 1))),
  }
}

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
      let detached: DetachedPty.ServiceRecord | undefined
      if (process.env.CODERRUPEE_DETACHED_PTY_RUNTIME === "1") {
        const command = input.command || created.command
        detached = yield* Effect.promise(() =>
          DetachedPty.spawnDetachedPty({
            id: created.id,
            command,
            args: input.args ? [...input.args] : created.args,
            cwd: input.cwd ?? created.cwd,
            env: input.env,
            size: input.size ?? { cols: 80, rows: 24 },
            title: input.title ?? created.title,
            sessionID: input.sessionID,
            directory: input.location.directory,
          }),
        ).pipe(Effect.catch(() => Effect.succeed(undefined)))
      }
      meta.set(created.id, {
        sessionID: input.sessionID,
        location: input.location,
        size: input.size ?? { cols: 80, rows: 24 },
        userTitle: null,
        controller: null,
        attachments: new Map(),
        ...(detached === undefined ? {} : { detached }),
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

    const detachedRecord = Effect.fnUntraced(function* (ptyID: PtyID) {
      const entry = meta.get(ptyID)
      if (entry?.detached) return entry.detached
      return yield* Effect.promise(() => DetachedPty.readServiceRecord(ptyID)).pipe(Effect.orElseSucceed(() => undefined))
    })

    const detachedOutput = Effect.fnUntraced(function* (ptyID: PtyID) {
      const record = yield* detachedRecord(ptyID)
      if (!record) return undefined
      const result = yield* Effect.promise(() => DetachedPty.request(record, "output")).pipe(
        Effect.catch(() => Effect.succeed(undefined)),
      )
      if (!result?.ok || typeof result.text !== "string") return undefined
      return result.text
    })

    const remove = Effect.fn("PersistentPty.remove")(function* (ptyID: PtyID) {
      const entry = meta.get(ptyID)
      if (!entry) return yield* new NotFoundError({ ptyID })
      const pty = yield* ptyAt(entry.location)
      yield* pty.remove(ptyID).pipe(Effect.orDie)
      const detached = yield* detachedRecord(ptyID)
      if (detached) yield* Effect.promise(() => DetachedPty.stopDetachedPty(detached)).pipe(Effect.ignore)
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
      const detachedText = yield* detachedOutput(ptyID)
      const output = detachedText === undefined ? yield* pty.output(ptyID).pipe(Effect.orDie) : { text: detachedText }
      const base = yield* info(ptyID).pipe(Effect.orDie)
      return {
        info: base,
        text: plain(output.text),
        checkpoint: encodeText(output.text),
        cursor: cursorAt(output.text, base.size.cols, base.size.rows),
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
      const detachedText = yield* detachedOutput(terminal.id)
      const output = detachedText === undefined ? yield* pty.output(terminal.id).pipe(Effect.orDie) : { text: detachedText }
      const text = plain(output.text).split("\n")
      const limit = input.lines ?? terminal.size.rows
      return {
        ptyID: terminal.id,
        title: terminal.userTitle ?? terminal.title,
        cwd: terminal.cwd,
        foregroundProcess: null,
        screen: {
          text: text.slice(Math.max(0, text.length - limit)).join("\n"),
          cols: terminal.size.cols,
          rows: terminal.size.rows,
          cursor: cursorAt(output.text, terminal.size.cols, terminal.size.rows),
        },
      }
    })

    const attach = Effect.fn("PersistentPty.attach")(function* (ptyID: PtyID, input: AttachInput) {
      const entry = meta.get(ptyID)
      if (!entry) return yield* new NotFoundError({ ptyID })
      const pty = yield* ptyAt(entry.location)
      const previous = entry.controller
      const role: "controller" | "observer" =
        input.role !== "observer" && (input.takeover || !entry.controller || entry.controller === input.attachmentID)
          ? "controller"
          : "observer"
      if (role === "controller") entry.controller = input.attachmentID
      const listener: AttachmentListener = { onEvent: input.onEvent }
      entry.attachments.set(input.attachmentID, listener)
      const underlying = yield* pty
        .attach(ptyID, {
          cursor: input.cursor,
          onData: (chunk) => listener.onEvent({ type: "output", data: encodeText(chunk) }),
          onEnd: (event) => listener.onEvent({ type: "exited", exitCode: event.exitCode ?? null }),
        })
        .pipe(
          Effect.mapError((error) =>
            error._tag === "Pty.NotFoundError" ? new NotFoundError({ ptyID }) : error,
          ),
        )
      if (role === "controller" && previous && previous !== input.attachmentID)
        for (const attachment of entry.attachments.values())
          attachment.onEvent({ type: "controller_changed", attachmentID: input.attachmentID })
      const terminal = yield* info(ptyID).pipe(Effect.orDie)
      return {
        info: terminal,
        role,
        replay: encodeText(underlying.replay),
        endOffset: underlying.cursor,
        activate: underlying.activate,
        detach: () => {
          entry.attachments.delete(input.attachmentID)
          if (entry.controller === input.attachmentID) {
            entry.controller = null
            for (const attachment of entry.attachments.values())
              attachment.onEvent({ type: "controller_changed", attachmentID: null })
          }
          underlying.detach()
        },
        control: Effect.fnUntraced(function* (cols, rows) {
          if (entry.controller !== input.attachmentID) {
            entry.controller = input.attachmentID
            for (const attachment of entry.attachments.values())
              attachment.onEvent({ type: "controller_changed", attachmentID: input.attachmentID })
          }
          entry.size = { cols, rows }
          const current = yield* ptyAt(entry.location)
          yield* current.update(ptyID, { size: { cols, rows } }).pipe(Effect.ignore)
          const output = yield* current
            .output(ptyID)
            .pipe(Effect.catch(() => Effect.succeed(undefined)))
          const checkpoint = encodeText(output?.text ?? "")
          for (const attachment of entry.attachments.values())
            attachment.onEvent({ type: "resized", cols, rows, checkpoint })
        }),
        input: Effect.fnUntraced(function* (_cols, _rows, data) {
          if (entry.controller !== input.attachmentID) return
          const current = yield* ptyAt(entry.location)
          yield* current.write(ptyID, decodeText(data)).pipe(Effect.ignore)
        }),
      }
    })

    const handoff = Effect.fn("PersistentPty.handoff")(function* () {
      const records = yield* Effect.promise(() => DetachedPty.listServiceRecords()).pipe(
        Effect.orElseSucceed(() => [] as DetachedPty.ServiceRecord[]),
      )
      const active = records.find((record) => meta.has(PtyID.ascending(record.id)))
      if (!active) return null
      const entry = meta.get(PtyID.ascending(active.id))
      return {
        directory: entry?.location.directory ?? process.cwd(),
        instanceID: active.id,
        ticket: active.token,
        expiresAt: Date.now() + 60_000,
      }
    })

    const shutdown = Effect.fn("PersistentPty.shutdown")(function* () {
      for (const entry of meta.values()) {
        if (entry.detached) yield* Effect.promise(() => DetachedPty.stopDetachedPty(entry.detached!)).pipe(Effect.ignore)
      }
      yield* Effect.promise(() => DetachedPty.stopAllDetachedPtys()).pipe(Effect.ignore)
    })

    return Service.of({ list, create, get, update, remove, snapshot, read, attach, handoff, shutdown })
  }),
)

export const node = makeGlobalNode({
  service: Service,
  layer,
  deps: [EventV2.node, LocationServiceMap.node],
})

