import { args, preferred, acceptable } from "@coderrupee/core/shell"
import { Global } from "@coderrupee/core/global"
import { Shell } from "@coderrupee/schema/shell"
import { spawn, type ChildProcess } from "node:child_process"
import { appendFile, mkdir, readFile, rm, stat } from "node:fs/promises"
import path from "node:path"
import { Context, Effect, Layer, Schema } from "effect"

export class NotFoundError extends Schema.TaggedError<NotFoundError>()("Shell.NotFoundError", {
  id: Shell.ID,
}) {}

export class CreateError extends Schema.TaggedError<CreateError>()("Shell.CreateError", {
  message: Schema.String,
}) {}

type Entry = {
  info: Shell.Info
  child: ChildProcess
}

// Running entries are process-local, which matches the fork's single-process server model.
// Each entry keeps the capture file path so `output` can page it after the process exits.
const entries = new Map<string, Entry>()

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

function shellFile() {
  return preferred() ?? acceptable() ?? (process.platform === "win32" ? "cmd.exe" : "/bin/sh")
}

const layer: Layer.Layer<Service> = Layer.succeed(
  Service,
  Service.of({
    list: (directory) =>
      Effect.sync(() =>
        [...entries.values()]
          .map((entry) => entry.info)
          .filter((info) => info.cwd === directory && info.status === "running"),
      ),

    get: (directory, id) =>
      Effect.suspend(() => {
        const entry = entries.get(`${directory}\0${id}`)
        return entry ? Effect.succeed(entry.info) : Effect.fail(new NotFoundError({ id }))
      }),

    create: (directory, input) =>
      Effect.gen(function* () {
        const cwd = input.cwd ?? directory
        const file = shellFile()
        const id = Shell.ID.create()
        const capture = path.join(Global.Path.data, "shell", `${id}.txt`)
        yield* Effect.tryPromise({
          try: async () => {
            await mkdir(path.dirname(capture), { recursive: true })
            await appendFile(capture, "")
          },
          catch: (error) => new CreateError({ message: String(error) }),
        })

        const info = Shell.Info.make({
          id,
          status: "running",
          command: input.command,
          cwd,
          shell: file,
          file: capture,
          metadata: input.metadata ?? {},
          time: { started: Date.now() },
        })

        const child = yield* Effect.try({
          try: () => spawn(file, args(file, input.command, cwd), { cwd, windowsHide: true }),
          catch: (error) => new CreateError({ message: String(error) }),
        })

        const entry: Entry = { info, child }
        entries.set(`${directory}\0${id}`, entry)

        const finish = (status: Shell.Status, exit?: number) => {
          const current = entries.get(`${directory}\0${id}`)
          if (!current) return
          current.info = {
            ...current.info,
            status,
            exit,
            time: { ...current.info.time, completed: Date.now() },
          }
        }

        child.stdout?.on("data", (chunk: Buffer) => {
          appendFile(capture, chunk).catch(() => undefined)
        })
        child.stderr?.on("data", (chunk: Buffer) => {
          appendFile(capture, chunk).catch(() => undefined)
        })
        child.on("error", () => finish("exited"))
        child.on("exit", (code, signal) => {
          if (entries.get(`${directory}\0${id}`)?.info.status === "timeout") return
          finish(signal ? "killed" : "exited", code ?? undefined)
        })

        if (input.timeout !== undefined) {
          const timer = setTimeout(() => {
            const current = entries.get(`${directory}\0${id}`)
            if (current?.info.status !== "running") return
            finish("timeout")
            current.child.kill()
          }, input.timeout)
          child.on("exit", () => clearTimeout(timer))
        }

        return info
      }),

    output: (directory, id, input) =>
      Effect.gen(function* () {
        const entry = entries.get(`${directory}\0${id}`)
        if (!entry) return yield* new NotFoundError({ id })
        const cursor = input?.cursor ?? 0
        const limit = input?.limit ?? DEFAULT_LIMIT
        const size = yield* Effect.tryPromise({ try: () => stat(entry.info.file), catch: () => undefined }).pipe(
          Effect.map((value) => value?.size ?? 0),
          Effect.catch(() => Effect.succeed(0)),
        )
        const bytes = yield* Effect.tryPromise({ try: () => readFile(entry.info.file), catch: () => undefined }).pipe(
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
        const entry = entries.get(`${directory}\0${id}`)
        if (!entry) return yield* new NotFoundError({ id })
        entry.child.kill()
        yield* Effect.tryPromise({ try: () => rm(entry.info.file, { force: true }), catch: () => undefined }).pipe(
          Effect.catch(() => Effect.void),
        )
        entries.delete(`${directory}\0${id}`)
      }),
  }),
)

export const defaultLayer = layer

export * as ShellService from "./service"
