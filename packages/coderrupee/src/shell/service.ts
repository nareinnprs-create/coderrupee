import { args, preferred, acceptable, killTree } from "@coderrupee/core/shell"
import { Database } from "@coderrupee/core/database/database"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { Global } from "@coderrupee/core/global"
import { AbsolutePath } from "@coderrupee/core/schema"
import { ShellTable } from "@coderrupee/core/shell/sql"
import { Shell } from "@coderrupee/schema/shell"
import { and, eq } from "drizzle-orm"
import { spawn, type ChildProcess } from "node:child_process"
import { appendFile, mkdir, readdir, readFile, rm, stat } from "node:fs/promises"
import path from "node:path"
import { Context, Duration, Effect, Layer, Schedule, Schema } from "effect"

export class NotFoundError extends Schema.TaggedError<NotFoundError>()("Shell.NotFoundError", {
  id: Shell.ID,
}) {}

export class CreateError extends Schema.TaggedError<CreateError>()("Shell.CreateError", {
  message: Schema.String,
}) {}

type Entry = {
  directory: string
  info: Shell.Info
  child: ChildProcess
  persisted: Promise<void>
}

type Row = typeof ShellTable.$inferSelect

export const RETENTION = Duration.days(7)
export const DIRECTORY = "shell"

const DEFAULT_LIMIT = 65_536

export interface Interface {
  readonly create: (directory: string, input: Shell.CreateInput) => Effect.Effect<Shell.Info, CreateError>
  readonly list: (directory: string) => Effect.Effect<Shell.Info[]>
  readonly get: (directory: string, id: Shell.ID) => Effect.Effect<Shell.Info, NotFoundError>
  readonly output: (
    directory: string,
    id: Shell.ID,
    input?: Shell.OutputInput,
  ) => Effect.Effect<Shell.Output, NotFoundError>
  readonly remove: (directory: string, id: Shell.ID) => Effect.Effect<void, NotFoundError>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/ShellService") {}

export const cleanup = Effect.fn("Shell.cleanup")(function* (options?: {
  directory?: string
  retention?: Duration.Input
}) {
  const directory = options?.directory ?? path.join(Global.Path.data, DIRECTORY)
  const retention = options?.retention ?? RETENTION
  const cutoff = Date.now() - Duration.toMillis(retention)
  const entries = yield* Effect.tryPromise({
    try: () => readdir(directory, { withFileTypes: true }),
    catch: () => undefined,
  }).pipe(Effect.catch(() => Effect.succeed([])))
  const matches = (name: string) => /^sh_[A-Za-z0-9]+\.(txt|out)$/.test(name)
  const files: string[] = []
  for (const entry of entries) {
    if (entry.isFile() && matches(entry.name)) {
      files.push(path.join(directory, entry.name))
      continue
    }
    if (!entry.isDirectory()) continue
    const nested = yield* Effect.tryPromise({
      try: () => readdir(path.join(directory, entry.name), { withFileTypes: true }),
      catch: () => undefined,
    }).pipe(Effect.catch(() => Effect.succeed([])))
    for (const child of nested) {
      if (child.isFile() && matches(child.name)) files.push(path.join(directory, entry.name, child.name))
    }
  }
  yield* Effect.forEach(
    files,
    (file) =>
      Effect.gen(function* () {
        const info = yield* Effect.tryPromise({ try: () => stat(file), catch: () => undefined }).pipe(
          Effect.catch(() => Effect.succeed(undefined)),
        )
        if (!info || info.mtimeMs >= cutoff) return
        yield* Effect.tryPromise({ try: () => rm(file, { force: true }), catch: () => undefined }).pipe(
          Effect.catch(() => Effect.void),
        )
      }),
    { concurrency: 8, discard: true },
  )
})

function shellFile() {
  return preferred() ?? acceptable() ?? (process.platform === "win32" ? "cmd.exe" : "/bin/sh")
}

function rowToInfo(row: Row): Shell.Info {
  return Shell.Info.make({
    id: row.id,
    status: row.status,
    command: row.command,
    cwd: row.cwd,
    shell: row.shell,
    file: row.file,
    ...(row.pid !== null ? { pid: row.pid } : {}),
    ...(row.exit !== null ? { exit: row.exit } : {}),
    ...(row.signal !== null ? { signal: row.signal } : {}),
    metadata: row.metadata ?? {},
    time: {
      started: row.time_started,
      ...(row.time_completed !== null ? { completed: row.time_completed } : {}),
    },
  })
}

export const layer: Layer.Layer<Service, never, Database.Service> = Layer.effect(
  Service,
  Effect.gen(function* () {
    const { db } = yield* Database.Service
    const entries = new Map<string, Entry>()
    const key = (directory: string, id: string) => `${directory}\0${id}`
    const location = (directory: string) => AbsolutePath.make(path.resolve(directory))

    yield* db
      .update(ShellTable)
      .set({ status: "killed", time_completed: Date.now() })
      .where(eq(ShellTable.status, "running"))
      .run()
      .pipe(Effect.orDie)

    yield* cleanup().pipe(
      Effect.catchCause((cause) => Effect.logError("shell cleanup failed", { cause })),
      Effect.repeat(Schedule.spaced(Duration.hours(1))),
      Effect.forkScoped,
    )

    return Service.of({
      list: (directory) =>
        Effect.gen(function* () {
          const local = [...entries.values()]
            .filter((entry) => entry.directory === directory && entry.info.status === "running")
            .map((entry) => entry.info)
          const localIds = new Set([...entries.values()].map((entry) => entry.info.id))
          const rows = yield* db
            .select()
            .from(ShellTable)
            .where(and(eq(ShellTable.directory, location(directory)), eq(ShellTable.status, "running")))
            .all()
            .pipe(Effect.orDie)
          return [
            ...local,
            ...rows.filter((row) => !localIds.has(row.id)).map(rowToInfo),
          ]
        }),

      get: (directory, id) =>
        Effect.gen(function* () {
          const entry = entries.get(key(directory, id))
          if (entry) {
            yield* Effect.promise(() => entry.persisted)
            return entry.info
          }
          const row = yield* db
            .select()
            .from(ShellTable)
            .where(and(eq(ShellTable.directory, location(directory)), eq(ShellTable.id, id)))
            .get()
            .pipe(Effect.orDie)
          if (!row) return yield* new NotFoundError({ id })
          return rowToInfo(row)
        }),

      create: (directory, input) =>
        Effect.gen(function* () {
          const cwd = input.cwd ?? directory
          const file = shellFile()
          const id = Shell.ID.create()
          const capture = path.join(Global.Path.data, DIRECTORY, `${id}.txt`)
          yield* Effect.tryPromise({
            try: async () => {
              await mkdir(path.dirname(capture), { recursive: true })
              await appendFile(capture, "")
            },
            catch: (error) => new CreateError({ message: String(error) }),
          })

          const child = yield* Effect.try({
            try: () =>
              spawn(file, args(file, input.command, cwd), {
                cwd,
                windowsHide: true,
                detached: process.platform !== "win32",
              }),
            catch: (error) => new CreateError({ message: String(error) }),
          })

          const info = Shell.Info.make({
            id,
            status: "running",
            command: input.command,
            cwd,
            shell: file,
            file: capture,
            ...(child.pid !== undefined ? { pid: child.pid } : {}),
            metadata: input.metadata ?? {},
            time: { started: Date.now() },
          })

          yield* db
            .insert(ShellTable)
            .values({
              id,
              directory: location(directory),
              status: info.status,
              command: info.command,
              cwd: AbsolutePath.make(path.resolve(info.cwd)),
              shell: info.shell,
              file: AbsolutePath.make(info.file),
              pid: info.pid ?? null,
              exit: null,
              signal: null,
              metadata: info.metadata,
              time_started: info.time.started,
              time_completed: null,
            })
            .run()
            .pipe(
              Effect.mapError((error) => new CreateError({ message: String(error) })),
              Effect.tapError(() => Effect.sync(() => child.kill())),
            )

          const entry: Entry = { directory, info, child, persisted: Promise.resolve() }
          entries.set(key(directory, id), entry)

          let writes: Promise<unknown> = Promise.resolve()
          const captureChunk = (chunk: Buffer) => {
            writes = writes.then(() => appendFile(capture, chunk)).catch(() => undefined)
          }
          let finalized = false
          let timedOut = false
          let timeoutCompleted: number | undefined

          const finish = (status: Shell.Status, exit?: number, signal?: string, completed = Date.now()) => {
            const current = entries.get(key(directory, id))
            if (!current || finalized) return
            finalized = true
            current.info = {
              ...current.info,
              status,
              ...(exit !== undefined ? { exit } : {}),
              ...(signal !== undefined ? { signal } : {}),
              time: { ...current.info.time, completed },
            }
            const next = current.info
            current.persisted = writes.then(async () => {
              try {
                await Effect.runPromise(
                  db
                    .update(ShellTable)
                    .set({
                      status: next.status,
                      exit: next.exit ?? null,
                      signal: next.signal ?? null,
                      time_completed: next.time.completed ?? null,
                    })
                    .where(eq(ShellTable.id, id))
                    .run(),
                )
              } catch {
                return
              }
            })
          }

          const finalize = (status: Shell.Status, exit?: number, signal?: string, completed?: number) => {
            void writes.finally(() => finish(status, exit, signal, completed))
          }

          child.stdout?.on("data", captureChunk)
          child.stderr?.on("data", captureChunk)
          child.on("error", () => finalize(timedOut ? "timeout" : "exited", undefined, undefined, timeoutCompleted))
          child.on("close", (code, signal) => {
            if (timedOut) {
              finalize("timeout", code ?? undefined, signal ?? undefined, timeoutCompleted)
              return
            }
            finalize(signal ? "killed" : "exited", code ?? undefined, signal ?? undefined)
          })

          if (input.timeout !== undefined && input.timeout > 0) {
            const timer = setTimeout(() => {
              const current = entries.get(key(directory, id))
              if (!current || finalized || current.info.status !== "running") return
              timedOut = true
              timeoutCompleted = Date.now()
              void killTree(current.child).catch(() => undefined)
            }, input.timeout)
            child.on("close", () => clearTimeout(timer))
            child.on("error", () => clearTimeout(timer))
          }

          return info
        }),

      output: (directory, id, input) =>
        Effect.gen(function* () {
          const entry = entries.get(key(directory, id))
          const row = entry
            ? undefined
            : yield* db
                .select()
                .from(ShellTable)
                .where(and(eq(ShellTable.directory, location(directory)), eq(ShellTable.id, id)))
                .get()
                .pipe(Effect.orDie)
          if (!entry && !row) return yield* new NotFoundError({ id })
          const file = entry?.info.file ?? row!.file
          const cursor = input?.cursor ?? 0
          const limit = input?.limit ?? DEFAULT_LIMIT
          const size = yield* Effect.tryPromise({ try: () => stat(file), catch: () => undefined }).pipe(
            Effect.map((value) => value?.size ?? 0),
            Effect.catch(() => Effect.succeed(0)),
          )
          const bytes = yield* Effect.tryPromise({ try: () => readFile(file), catch: () => undefined }).pipe(
            Effect.catch(() => Effect.succeed(undefined)),
          )
          const slice = bytes ? bytes.subarray(cursor, cursor + limit) : Buffer.alloc(0)
          return Shell.Output.make({
            output: slice.toString("utf8"),
            cursor: Math.min(cursor + slice.length, size),
            size,
            truncated: cursor + slice.length < size,
          })
        }),

      remove: (directory, id) =>
        Effect.gen(function* () {
          const entry = entries.get(key(directory, id))
          const row = entry
            ? undefined
            : yield* db
                .select()
                .from(ShellTable)
                .where(and(eq(ShellTable.directory, location(directory)), eq(ShellTable.id, id)))
                .get()
                .pipe(Effect.orDie)
          if (!entry && !row) return yield* new NotFoundError({ id })
          const file = entry?.info.file ?? row!.file
          if (entry) {
            entries.delete(key(directory, id))
            void killTree(entry.child).catch(() => undefined)
          }
          yield* db
            .delete(ShellTable)
            .where(and(eq(ShellTable.directory, location(directory)), eq(ShellTable.id, id)))
            .run()
            .pipe(Effect.orDie)
          yield* Effect.tryPromise({ try: () => rm(file, { force: true }), catch: () => undefined }).pipe(
            Effect.catch(() => Effect.void),
          )
        }),
    })
  }),
)

export const defaultLayer = layer.pipe(Layer.provide(LayerNode.compile(Database.node)))

export const node = LayerNode.make({
  service: Service,
  layer,
  deps: [Database.node],
})

export * as ShellService from "./service"
