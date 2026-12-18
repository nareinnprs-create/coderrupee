import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { path } from "@coderrupee/core/effect/app-node-platform"
import { Global } from "@coderrupee/core/global"
import { InstanceStore } from "@/project/instance-store"
import { Project } from "@/project/project"
import { Database } from "@coderrupee/core/database/database"
import { AbsolutePath } from "@coderrupee/core/schema"
import { WorktreeTable } from "@coderrupee/core/worktree/sql"
import { and, asc, desc, eq, isNull } from "drizzle-orm"
import { ProjectTable } from "@coderrupee/core/project/sql"
import type { ProjectV2 } from "@coderrupee/core/project"
import { Slug } from "@coderrupee/core/util/slug"
import { errorMessage } from "../util/error"
import { GlobalBus } from "@/bus/global"
import { Git } from "@/git"
import { Effect, Layer, Path, Schema, Scope, Context } from "effect"
import { ChildProcess } from "effect/process"
import { FSUtil } from "@coderrupee/core/fs-util"
import { AppProcess } from "@coderrupee/core/process"
import { InstanceState } from "@/effect/instance-state"
import { WorktreeEvent } from "@coderrupee/schema/worktree-event"

export const Event = WorktreeEvent

export const Info = Schema.Struct({
  name: Schema.String,
  branch: Schema.optional(Schema.String),
  directory: Schema.String,
}).annotate({ identifier: "Worktree" })
export type Info = Schema.Schema.Type<typeof Info>

export const CreateInput = Schema.Struct({
  name: Schema.optional(Schema.String),
  startCommand: Schema.optional(
    Schema.String.annotate({ description: "Additional startup script to run after the project's start command" }),
  ),
}).annotate({ identifier: "WorktreeCreateInput" })
export type CreateInput = Schema.Schema.Type<typeof CreateInput>

export const RemoveInput = Schema.Struct({
  directory: Schema.String,
}).annotate({ identifier: "WorktreeRemoveInput" })
export type RemoveInput = Schema.Schema.Type<typeof RemoveInput>

export const ResetInput = Schema.Struct({
  directory: Schema.String,
}).annotate({ identifier: "WorktreeResetInput" })
export type ResetInput = Schema.Schema.Type<typeof ResetInput>

export class NotGitError extends Schema.TaggedError<NotGitError>()("WorktreeNotGitError", {
  message: Schema.String,
}) {}

export class NameGenerationFailedError extends Schema.TaggedError<NameGenerationFailedError>()(
  "WorktreeNameGenerationFailedError",
  {
    message: Schema.String,
  },
) {}

export class CreateFailedError extends Schema.TaggedError<CreateFailedError>()("WorktreeCreateFailedError", {
  message: Schema.String,
}) {}

export class StartCommandFailedError extends Schema.TaggedError<StartCommandFailedError>()(
  "WorktreeStartCommandFailedError",
  {
    message: Schema.String,
  },
) {}

export class RemoveFailedError extends Schema.TaggedError<RemoveFailedError>()("WorktreeRemoveFailedError", {
  message: Schema.String,
  forceRequired: Schema.optional(Schema.Boolean),
}) {}

export class ResetFailedError extends Schema.TaggedError<ResetFailedError>()("WorktreeResetFailedError", {
  message: Schema.String,
}) {}

export class ListFailedError extends Schema.TaggedError<ListFailedError>()("WorktreeListFailedError", {
  message: Schema.String,
}) {}

export type Error =
  | NotGitError
  | NameGenerationFailedError
  | CreateFailedError
  | StartCommandFailedError
  | RemoveFailedError
  | ResetFailedError
  | ListFailedError

function slugify(input: string) {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "")
}

function failedRemoves(...chunks: string[]) {
  return chunks.filter(Boolean).flatMap((chunk) =>
    chunk
      .split("\n")
      .map((line) => line.trim())
      .flatMap((line) => {
        const match = line.match(/^warning:\s+failed to remove\s+(.+):\s+/i)
        if (!match) return []
        const value = match[1]?.trim().replace(/^['"]|['"]$/g, "")
        if (!value) return []
        return [value]
      }),
  )
}

// ---------------------------------------------------------------------------
// Effect service
// ---------------------------------------------------------------------------

export type InventoryInfo = {
  directory: string
  strategy?: string
}

export type ProjectListInput = {
  projectID: ProjectV2.ID
}

export type ProjectCreateInput = {
  projectID: ProjectV2.ID
  from?: string
  branch?: string
  directory?: string
  name?: string
}

export type ProjectRemoveInput = {
  projectID: ProjectV2.ID
  directory: string
  force: boolean
}

export interface Interface {
  readonly makeWorktreeInfo: (options?: { name?: string; detached?: boolean }) => Effect.Effect<Info, Error>
  readonly createFromInfo: (info: Info, startCommand?: string) => Effect.Effect<void, Error>
  readonly create: {
    (input: ProjectCreateInput): Effect.Effect<{ directory: string }, Error>
    (input?: CreateInput): Effect.Effect<Info, Error>
  }
  readonly list: {
    (input: ProjectListInput): Effect.Effect<InventoryInfo[], Error>
    (): Effect.Effect<(Omit<Info, "branch"> & { branch?: string })[], Error>
  }
  readonly remove: {
    (input: ProjectRemoveInput): Effect.Effect<boolean, Error>
    (input: RemoveInput): Effect.Effect<boolean, Error>
  }
  readonly refresh: (input: ProjectListInput) => Effect.Effect<void, Error>
  readonly reset: (input: ResetInput) => Effect.Effect<boolean, Error>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/Worktree") {}

type GitResult = { code: number; text: string; stderr: string }

const layer: Layer.Layer<
  Service,
  never,
  | FSUtil.Service
  | Path.Path
  | AppProcess.Service
  | Git.Service
  | Project.Service
  | InstanceStore.Service
  | Database.Service
> = Layer.effect(
  Service,
  Effect.gen(function* () {
    const scope = yield* Scope.Scope
    const fs = yield* FSUtil.Service
    const pathSvc = yield* Path.Path
    const appProcess = yield* AppProcess.Service
    const { db } = yield* Database.Service
    const gitSvc = yield* Git.Service
    const project = yield* Project.Service
    const store = yield* InstanceStore.Service

    const git = Effect.fnUntraced(
      function* (args: string[], opts?: { cwd?: string }) {
        const result = yield* appProcess.run(
          ChildProcess.make("git", args, { cwd: opts?.cwd, extendEnv: true, stdin: "ignore" }),
        )
        return {
          code: result.exitCode,
          text: result.stdout.toString("utf8"),
          stderr: result.stderr.toString("utf8"),
        } satisfies GitResult
      },
      Effect.catch((e) =>
        Effect.succeed({
          code: 1,
          text: "",
          stderr: e instanceof Error ? e.message : String(e),
        } satisfies GitResult),
      ),
    )

    const MAX_NAME_ATTEMPTS = 26
    const candidate = Effect.fn("Worktree.candidate")(function* (input: {
      root: string
      name?: string
      detached?: boolean
    }) {
      const ctx = yield* InstanceState.context
      for (const attempt of Array.from({ length: MAX_NAME_ATTEMPTS }, (_, i) => i)) {
        const name = input.name ? (attempt === 0 ? input.name : `${input.name}-${Slug.create()}`) : Slug.create()
        const branch = input.detached ? undefined : `coderrupee/${name}`
        const directory = pathSvc.join(input.root, name)

        if (yield* fs.exists(directory).pipe(Effect.orDie)) continue

        if (branch) {
          const ref = `refs/heads/${branch}`
          const branchCheck = yield* git(["show-ref", "--verify", "--quiet", ref], { cwd: ctx.worktree })
          if (branchCheck.code === 0) continue
        }

        return { name, directory, ...(branch ? { branch } : {}) }
      }
      return yield* new NameGenerationFailedError({ message: "Failed to generate a unique worktree name" })
    })

    const makeWorktreeInfo = Effect.fn("Worktree.makeWorktreeInfo")(function* (input?: {
      name?: string
      detached?: boolean
    }) {
      const ctx = yield* InstanceState.context
      if (ctx.project.vcs !== "git") {
        return yield* new NotGitError({ message: "Worktrees are only supported for git projects" })
      }

      const root = pathSvc.join(Global.Path.data, "worktree", ctx.project.id)
      yield* fs.makeDirectory(root, { recursive: true }).pipe(Effect.orDie)

      return yield* candidate({ root, name: input?.name ? slugify(input.name) : "", detached: input?.detached })
    })

    const setup = Effect.fnUntraced(function* (info: Info) {
      const ctx = yield* InstanceState.context
      const created = yield* git(
        info.branch
          ? ["worktree", "add", "--no-checkout", "-b", info.branch, info.directory]
          : ["worktree", "add", "--no-checkout", "--detach", info.directory, "HEAD"],
        { cwd: ctx.worktree },
      )
      if (created.code !== 0) {
        return yield* new CreateFailedError({
          message: created.stderr || created.text || "Failed to create git worktree",
        })
      }

      yield* project.addSandbox(ctx.project.id, info.directory).pipe(Effect.catch(() => Effect.void))
    })

    const canonical = Effect.fnUntraced(function* (input: string) {
      const abs = pathSvc.resolve(input)
      const real = yield* fs.realPath(abs).pipe(Effect.catch(() => Effect.succeed(abs)))
      const normalized = pathSvc.normalize(real)
      return process.platform === "win32" ? normalized.toLowerCase() : normalized
    })

    const inventoryList = Effect.fnUntraced(function* (projectID: ProjectV2.ID) {
      return yield* db
        .select()
        .from(WorktreeTable)
        .where(eq(WorktreeTable.project_id, projectID))
        .orderBy(desc(WorktreeTable.time_created), asc(WorktreeTable.directory))
        .all()
        .pipe(Effect.orDie)
    })

    const inventoryUpsert = Effect.fnUntraced(function* (
      projectID: ProjectV2.ID,
      directory: string,
      strategy?: string,
      replace = false,
    ) {
      const insert = db.insert(WorktreeTable).values({
        project_id: projectID,
        directory: AbsolutePath.make(directory),
        strategy: strategy ?? null,
      })
      if (replace) {
        yield* insert
          .onConflictDoUpdate({
            target: [WorktreeTable.project_id, WorktreeTable.directory],
            set: { strategy: strategy ?? null },
          })
          .run()
          .pipe(Effect.orDie)
        return
      }
      if (strategy) {
        yield* insert
          .onConflictDoUpdate({
            target: [WorktreeTable.project_id, WorktreeTable.directory],
            set: { strategy },
            setWhere: isNull(WorktreeTable.strategy),
          })
          .run()
          .pipe(Effect.orDie)
        return
      }
      yield* insert.onConflictDoNothing().run().pipe(Effect.orDie)
    })

    const inventoryRemove = Effect.fnUntraced(function* (projectID: ProjectV2.ID, directory: string) {
      yield* db
        .delete(WorktreeTable)
        .where(
          and(
            eq(WorktreeTable.project_id, projectID),
            eq(WorktreeTable.directory, AbsolutePath.make(directory)),
          ),
        )
        .run()
        .pipe(Effect.orDie)
    })

    const inventoryFind = Effect.fnUntraced(function* (projectID: ProjectV2.ID, directory: string) {
      const rows = yield* inventoryList(projectID)
      for (const row of rows) {
        if ((yield* canonical(row.directory)) === directory) return row
      }
      return undefined
    })

    const projectRow = Effect.fnUntraced(function* (projectID: ProjectV2.ID) {
      return yield* db.select().from(ProjectTable).where(eq(ProjectTable.id, projectID)).get().pipe(Effect.orDie)
    })

    const bootAt = Effect.fnUntraced(function* (
      info: Info,
      projectID: ProjectV2.ID,
      workspaceID: string | undefined,
      startCommand?: string,
    ) {
      const extra = startCommand?.trim()

      const populated = yield* git(["reset", "--hard"], { cwd: info.directory })
      if (populated.code !== 0) {
        const message = populated.stderr || populated.text || "Failed to populate worktree"
        yield* Effect.logError("worktree checkout failed", { directory: info.directory, message })
        GlobalBus.emit("event", {
          directory: info.directory,
          project: projectID,
          workspace: workspaceID,
          payload: { type: Event.Failed.type, properties: { message } },
        })
        return
      }

      const booted = yield* store.load({ directory: info.directory }).pipe(
        Effect.as(true),
        Effect.catch((error) =>
          Effect.gen(function* () {
            const message = errorMessage(error)
            yield* Effect.logError("worktree bootstrap failed", { directory: info.directory, message })
            GlobalBus.emit("event", {
              directory: info.directory,
              project: projectID,
              workspace: workspaceID,
              payload: { type: Event.Failed.type, properties: { message } },
            })
            return false
          }),
        ),
      )
      if (!booted) return

      GlobalBus.emit("event", {
        directory: info.directory,
        project: projectID,
        workspace: workspaceID,
        payload: {
          type: Event.Ready.type,
          properties: { name: info.name, ...(info.branch ? { branch: info.branch } : {}) },
        },
      })

      yield* runStartScripts(info.directory, { projectID, extra })
    })

    const boot = Effect.fnUntraced(function* (info: Info, startCommand?: string) {
      const ctx = yield* InstanceState.context
      const workspaceID = yield* InstanceState.workspaceID
      yield* bootAt(info, ctx.project.id, workspaceID, startCommand)
    })

    const createFromInfo = Effect.fn("Worktree.createFromInfo")(function* (info: Info, startCommand?: string) {
      const ctx = yield* InstanceState.context
      yield* setup(info)
      const directory = yield* canonical(info.directory)
      yield* inventoryUpsert(ctx.project.id, directory, "git", true)
      yield* boot(info, startCommand).pipe(
        Effect.catchCause((cause) => Effect.logError("worktree bootstrap failed", { cause })),
        Effect.forkIn(scope),
      )
    })

    const createLegacy = Effect.fn("Worktree.create")(function* (input?: CreateInput) {
      const info = yield* makeWorktreeInfo({ name: input?.name })
      yield* createFromInfo(info, input?.startCommand)
      return info
    })

    function parseWorktreeList(text: string) {
      return text
        .split("\n")
        .map((line) => line.trim())
        .reduce<{ path?: string; branch?: string }[]>((acc, line) => {
          if (!line) return acc
          if (line.startsWith("worktree ")) {
            acc.push({ path: line.slice("worktree ".length).trim() })
            return acc
          }
          const current = acc[acc.length - 1]
          if (!current) return acc
          if (line.startsWith("branch ")) {
            current.branch = line.slice("branch ".length).trim()
          }
          return acc
        }, [])
    }

    const locateWorktree = Effect.fnUntraced(function* (
      entries: { path?: string; branch?: string }[],
      directory: string,
    ) {
      for (const item of entries) {
        if (!item.path) continue
        const key = yield* canonical(item.path)
        if (key === directory) return item
      }
      return undefined
    })

    const listLegacy = Effect.fn("Worktree.list")(function* () {
      const ctx = yield* InstanceState.context
      if (ctx.project.vcs !== "git") {
        return []
      }

      const result = yield* git(["worktree", "list", "--porcelain"], { cwd: ctx.worktree })
      if (result.code !== 0) {
        return yield* new ListFailedError({ message: result.stderr || result.text || "Failed to read git worktrees" })
      }

      const primary = yield* canonical(ctx.project.worktree)
      const primaryName = pathSvc.basename(primary).toLowerCase()
      return yield* Effect.forEach(parseWorktreeList(result.text), (entry) =>
        Effect.gen(function* () {
          if (!entry.path) return undefined
          const directory = yield* canonical(entry.path)
          if (directory === primary) return undefined
          const name = pathSvc.basename(directory).toLowerCase()
          return {
            name: name === primaryName ? pathSvc.basename(pathSvc.dirname(directory)) : name,
            directory,
            ...(entry.branch ? { branch: entry.branch.replace(/^refs\/heads\//, "") } : {}),
          }
        }),
      ).pipe(Effect.map((items) => items.filter((item) => item !== undefined)))
    })

    function stopFsmonitor(target: string) {
      return fs.exists(target).pipe(
        Effect.orDie,
        Effect.flatMap((exists) => (exists ? git(["fsmonitor--daemon", "stop"], { cwd: target }) : Effect.void)),
      )
    }

    function cleanDirectory(target: string) {
      return Effect.tryPromise({
        try: async () => {
          const fsp = await import("fs/promises")
          const attempts = process.platform === "win32" ? 50 : 5
          for (const attempt of Array.from({ length: attempts }, (_, i) => i)) {
            try {
              await fsp.rm(target, { recursive: true, force: true })
              return
            } catch (error) {
              if (attempt === attempts - 1) throw error
              await new Promise((resolve) => setTimeout(resolve, 100))
            }
          }
        },
        catch: (error) =>
          new RemoveFailedError({ message: errorMessage(error) || "Failed to remove git worktree directory" }),
      })
    }

    const removeLegacy = Effect.fn("Worktree.remove")(function* (input: RemoveInput) {
      const ctx = yield* InstanceState.context
      if (ctx.project.vcs !== "git") {
        return yield* new NotGitError({ message: "Worktrees are only supported for git projects" })
      }

      const directory = yield* canonical(input.directory)

      // Preserve the loaded path casing for the store cache; `directory` is lowercased on Windows.
      if (directory !== (yield* canonical(ctx.worktree))) yield* store.disposeDirectory(input.directory)

      const list = yield* git(["worktree", "list", "--porcelain"], { cwd: ctx.worktree })
      if (list.code !== 0) {
        return yield* new RemoveFailedError({ message: list.stderr || list.text || "Failed to read git worktrees" })
      }

      const entries = parseWorktreeList(list.text)
      const entry = yield* locateWorktree(entries, directory)

      if (!entry?.path) {
        const directoryExists = yield* fs.exists(directory).pipe(Effect.orDie)
        if (directoryExists) {
          yield* stopFsmonitor(directory)
          yield* cleanDirectory(directory)
        }
        yield* inventoryRemove(ctx.project.id, directory)
        return true
      }

      // Git may return the original casing when a caller supplied a normalized Windows path.
      yield* store.disposeDirectory(entry.path)
      yield* stopFsmonitor(entry.path)
      const removed = yield* git(["worktree", "remove", "--force", entry.path], { cwd: ctx.worktree })
      if (removed.code !== 0) {
        const next = yield* git(["worktree", "list", "--porcelain"], { cwd: ctx.worktree })
        if (next.code !== 0) {
          return yield* new RemoveFailedError({
            message: removed.stderr || removed.text || next.stderr || next.text || "Failed to remove git worktree",
          })
        }

        const stale = yield* locateWorktree(parseWorktreeList(next.text), directory)
        if (stale?.path) {
          return yield* new RemoveFailedError({
            message: removed.stderr || removed.text || "Failed to remove git worktree",
          })
        }
      }

      yield* cleanDirectory(entry.path)
      yield* inventoryRemove(ctx.project.id, directory)

      const branch = entry.branch?.replace(/^refs\/heads\//, "")
      if (branch) {
        const deleted = yield* git(["branch", "-D", branch], { cwd: ctx.worktree })
        if (deleted.code !== 0) {
          return yield* new RemoveFailedError({
            message: deleted.stderr || deleted.text || "Failed to delete worktree branch",
          })
        }
      }

      return true
    })

    const gitExpect = Effect.fnUntraced(function* (
      args: string[],
      opts: { cwd: string },
      error: (r: GitResult) => Error,
    ) {
      const result = yield* git(args, opts)
      if (result.code !== 0) return yield* error(result)
      return result
    })

    const runStartCommand = Effect.fnUntraced(
      function* (directory: string, cmd: string) {
        const [shell, args] = process.platform === "win32" ? ["cmd", ["/c", cmd]] : ["bash", ["-lc", cmd]]
        const result = yield* appProcess.run(
          ChildProcess.make(shell, args as string[], { cwd: directory, extendEnv: true, stdin: "ignore" }),
        )
        return { code: result.exitCode, stderr: result.stderr.toString("utf8") }
      },
      Effect.catch(() => Effect.succeed({ code: 1, stderr: "" })),
    )

    const runStartScript = Effect.fnUntraced(function* (directory: string, cmd: string, kind: string) {
      const text = cmd.trim()
      if (!text) return true
      const result = yield* runStartCommand(directory, text)
      if (result.code === 0) return true
      yield* Effect.logError("worktree start command failed", { kind, directory, message: result.stderr })
      return false
    })

    const runStartScripts = Effect.fnUntraced(function* (
      directory: string,
      input: { projectID: ProjectV2.ID; extra?: string },
    ) {
      const row = yield* db
        .select()
        .from(ProjectTable)
        .where(eq(ProjectTable.id, input.projectID))
        .get()
        .pipe(Effect.orDie)
      const project = row ? Project.fromRow(row) : undefined
      const startup = project?.commands?.start?.trim() ?? ""
      const ok = yield* runStartScript(directory, startup, "project")
      if (!ok) return false
      yield* runStartScript(directory, input.extra ?? "", "worktree")
      return true
    })

    const prune = Effect.fnUntraced(function* (root: string, entries: string[]) {
      const base = yield* canonical(root)
      yield* Effect.forEach(
        entries,
        (entry) =>
          Effect.gen(function* () {
            const target = yield* canonical(pathSvc.resolve(root, entry))
            if (target === base) return
            if (!target.startsWith(`${base}${pathSvc.sep}`)) return
            yield* fs.remove(target, { recursive: true }).pipe(Effect.ignore)
          }),
        { concurrency: "unbounded" },
      )
    })

    const sweep = Effect.fnUntraced(function* (root: string) {
      const first = yield* git(["clean", "-ffdx"], { cwd: root })
      if (first.code === 0) return first

      const entries = failedRemoves(first.stderr, first.text)
      if (!entries.length) return first

      yield* prune(root, entries)
      return yield* git(["clean", "-ffdx"], { cwd: root })
    })

    const reset = Effect.fn("Worktree.reset")(function* (input: ResetInput) {
      const ctx = yield* InstanceState.context
      if (ctx.project.vcs !== "git") {
        return yield* new NotGitError({ message: "Worktrees are only supported for git projects" })
      }

      const directory = yield* canonical(input.directory)
      const primary = yield* canonical(ctx.worktree)
      if (directory === primary) {
        return yield* new ResetFailedError({ message: "Cannot reset the primary workspace" })
      }

      const list = yield* git(["worktree", "list", "--porcelain"], { cwd: ctx.worktree })
      if (list.code !== 0) {
        return yield* new ResetFailedError({ message: list.stderr || list.text || "Failed to read git worktrees" })
      }

      const entry = yield* locateWorktree(parseWorktreeList(list.text), directory)
      if (!entry?.path) {
        return yield* new ResetFailedError({ message: "Worktree not found" })
      }

      const worktreePath = entry.path

      const base = yield* gitSvc.defaultBranch(ctx.worktree)
      if (!base) {
        return yield* new ResetFailedError({ message: "Default branch not found" })
      }

      const sep = base.ref.indexOf("/")
      if (base.ref !== base.name && sep > 0) {
        const remote = base.ref.slice(0, sep)
        const branch = base.ref.slice(sep + 1)
        yield* gitExpect(
          ["fetch", remote, branch],
          { cwd: ctx.worktree },
          (r) => new ResetFailedError({ message: r.stderr || r.text || `Failed to fetch ${base.ref}` }),
        )
      }

      yield* gitExpect(
        ["reset", "--hard", base.ref],
        { cwd: worktreePath },
        (r) => new ResetFailedError({ message: r.stderr || r.text || "Failed to reset worktree to target" }),
      )

      const cleanResult = yield* sweep(worktreePath)
      if (cleanResult.code !== 0) {
        return yield* new ResetFailedError({
          message: cleanResult.stderr || cleanResult.text || "Failed to clean worktree",
        })
      }

      yield* gitExpect(
        ["submodule", "update", "--init", "--recursive", "--force"],
        { cwd: worktreePath },
        (r) => new ResetFailedError({ message: r.stderr || r.text || "Failed to update submodules" }),
      )

      yield* gitExpect(
        ["submodule", "foreach", "--recursive", "git", "reset", "--hard"],
        { cwd: worktreePath },
        (r) => new ResetFailedError({ message: r.stderr || r.text || "Failed to reset submodules" }),
      )

      yield* gitExpect(
        ["submodule", "foreach", "--recursive", "git", "clean", "-fdx"],
        { cwd: worktreePath },
        (r) => new ResetFailedError({ message: r.stderr || r.text || "Failed to clean submodules" }),
      )

      const status = yield* git(["-c", "core.fsmonitor=false", "status", "--porcelain=v1"], { cwd: worktreePath })
      if (status.code !== 0) {
        return yield* new ResetFailedError({ message: status.stderr || status.text || "Failed to read git status" })
      }

      if (status.text.trim()) {
        return yield* new ResetFailedError({ message: `Worktree reset left local changes:\n${status.text.trim()}` })
      }

      yield* runStartScripts(worktreePath, { projectID: ctx.project.id }).pipe(
        Effect.catchCause((cause) => Effect.logError("worktree start task failed", { cause })),
        Effect.forkIn(scope),
      )

      return true
    })

    const repoRoot = Effect.fnUntraced(function* (directory: string, fallback: string) {
      if (!(yield* fs.isDir(directory).pipe(Effect.orDie))) return fallback
      const result = yield* git(["worktree", "list", "--porcelain"], { cwd: directory })
      if (result.code !== 0) return fallback
      const main = parseWorktreeList(result.text).find((entry) => entry.path)
      return main?.path ?? fallback
    })

    const listProject = Effect.fn("Worktree.listProject")(function* (input: ProjectListInput) {
      const row = yield* projectRow(input.projectID)
      if (!row) return yield* new ListFailedError({ message: `Project not found: ${input.projectID}` })
      const rows = yield* inventoryList(input.projectID)
      return rows.map((item) => ({
        directory: item.directory,
        ...(item.strategy ? { strategy: item.strategy } : {}),
      }))
    })

    const createProject = Effect.fn("Worktree.createProject")(function* (input: ProjectCreateInput) {
      const row = yield* projectRow(input.projectID)
      if (!row) return yield* new CreateFailedError({ message: `Project not found: ${input.projectID}` })
      if (row.vcs !== "git") {
        return yield* new NotGitError({ message: "Worktrees are only supported for git projects" })
      }
      if (!(yield* fs.isDir(row.worktree).pipe(Effect.orDie))) {
        return yield* new CreateFailedError({ message: `Worktree directory unavailable: ${row.worktree}` })
      }
      const root = yield* canonical(row.worktree)
      const source = input.from ? yield* canonical(input.from) : root
      if (
        !(yield* fs.isDir(source).pipe(Effect.orDie)) ||
        (input.from && source !== root && !(yield* inventoryFind(input.projectID, source)))
      ) {
        return yield* new CreateFailedError({
          message: `Cannot create a worktree from ${input.from ?? row.worktree}: it is not a checkout of this project that supports worktrees, such as a git repository`,
        })
      }

      const parent = input.directory
        ? pathSvc.resolve(input.directory)
        : pathSvc.join(Global.Path.data, "worktree", input.projectID.slice(0, 6))
      yield* fs.makeDirectory(parent, { recursive: true }).pipe(Effect.orDie)
      const baseName = slugify(input.name?.trim() || "") || Slug.create()
      let suffix = 1
      let target = pathSvc.join(parent, baseName)
      while (yield* fs.exists(target).pipe(Effect.orDie)) {
        suffix++
        if (suffix > 10) {
          return yield* new CreateFailedError({ message: `Worktree destination already exists: ${target}` })
        }
        target = pathSvc.join(parent, `${baseName}-${suffix}`)
      }

      const created = yield* git(["worktree", "add", "--detach", "--", target, input.branch ?? "HEAD"], {
        cwd: source,
      })
      if (created.code !== 0) {
        return yield* new CreateFailedError({
          message: created.stderr || created.text || "Failed to create git worktree",
        })
      }

      const directory = yield* canonical(target)
      yield* inventoryUpsert(input.projectID, directory, "git", true)
      yield* project.addSandbox(input.projectID, directory).pipe(Effect.catch(() => Effect.void))
      yield* runStartScripts(directory, { projectID: input.projectID }).pipe(
        Effect.catchCause((cause) => Effect.logError("worktree start task failed", { cause })),
        Effect.forkIn(scope),
      )
      return { directory }
    })

    const removeProject = Effect.fn("Worktree.removeProject")(function* (input: ProjectRemoveInput) {
      const row = yield* projectRow(input.projectID)
      if (!row) return yield* new RemoveFailedError({ message: `Project not found: ${input.projectID}` })
      if (row.vcs !== "git") {
        return yield* new NotGitError({ message: "Worktrees are only supported for git projects" })
      }
      const directory = yield* canonical(input.directory)
      const stored = yield* inventoryFind(input.projectID, directory)
      if (!stored?.strategy) {
        return yield* new RemoveFailedError({ message: `Invalid worktree directory: ${input.directory}` })
      }

      if (directory !== (yield* canonical(row.worktree))) yield* store.disposeDirectory(input.directory)

      const exists = yield* fs.exists(directory).pipe(Effect.orDie)
      const cwd = exists ? yield* repoRoot(directory, row.worktree) : row.worktree
      const list = yield* git(["worktree", "list", "--porcelain"], { cwd })
      if (list.code !== 0) {
        return yield* new RemoveFailedError({ message: list.stderr || list.text || "Failed to read git worktrees" })
      }

      const entry = yield* locateWorktree(parseWorktreeList(list.text), directory)
      if (!entry?.path) {
        if (exists) {
          yield* stopFsmonitor(directory)
          yield* cleanDirectory(directory)
        }
        yield* inventoryRemove(input.projectID, stored.directory)
        yield* project.removeSandbox(input.projectID, stored.directory).pipe(Effect.catch(() => Effect.void))
        return true
      }

      yield* store.disposeDirectory(entry.path)
      yield* stopFsmonitor(entry.path)
      const removed = yield* git(["worktree", "remove", ...(input.force ? ["--force"] : []), entry.path], { cwd })
      if (removed.code !== 0) {
        const next = yield* git(["worktree", "list", "--porcelain"], { cwd })
        const stale = next.code === 0 ? yield* locateWorktree(parseWorktreeList(next.text), directory) : entry
        if (stale?.path) {
          const message = removed.stderr || removed.text || "Failed to remove git worktree"
          return yield* new RemoveFailedError({
            message,
            ...(!input.force && /modified or untracked files|is dirty/i.test(message) ? { forceRequired: true } : {}),
          })
        }
      }

      yield* cleanDirectory(entry.path)
      yield* inventoryRemove(input.projectID, stored.directory)
      yield* project.removeSandbox(input.projectID, stored.directory).pipe(Effect.catch(() => Effect.void))
      return true
    })

    const refresh = Effect.fn("Worktree.refresh")(function* (input: ProjectListInput) {
      const row = yield* projectRow(input.projectID)
      if (!row) return yield* new ListFailedError({ message: `Project not found: ${input.projectID}` })
      if (!(yield* fs.isDir(row.worktree).pipe(Effect.orDie))) {
        return yield* new ListFailedError({ message: `Worktree directory unavailable: ${row.worktree}` })
      }

      const stored = yield* inventoryList(input.projectID)
      const checked = yield* Effect.forEach(
        stored,
        (item) =>
          fs.isDir(item.directory).pipe(
            Effect.orDie,
            Effect.map((exists) => ({ ...item, exists })),
          ),
        { concurrency: "unbounded" },
      )
      const removed = checked.filter((item) => !item.exists)

      if (row.vcs !== "git") {
        yield* db
          .transaction((tx) =>
            Effect.forEach(
              removed,
              (item) =>
                tx
                  .delete(WorktreeTable)
                  .where(
                    and(
                      eq(WorktreeTable.project_id, input.projectID),
                      eq(WorktreeTable.directory, item.directory),
                    ),
                  )
                  .run()
                  .pipe(Effect.orDie),
              { discard: true },
            ),
          )
          .pipe(Effect.orDie)
        return
      }

      const roots = new Set<string>([row.worktree])
      for (const item of checked) if (item.exists) roots.add(item.directory)
      const discovered = new Map<string, { directory: string; strategy?: string }>()
      for (const root of roots) {
        if (!(yield* fs.isDir(root).pipe(Effect.orDie))) continue
        const result = yield* git(["worktree", "list", "--porcelain"], { cwd: root })
        if (result.code !== 0) continue
        const entries = parseWorktreeList(result.text)
        for (let index = 0; index < entries.length; index++) {
          const entry = entries[index]
          if (!entry?.path) continue
          const directory = yield* canonical(entry.path)
          if (discovered.has(directory)) continue
          if (!(yield* fs.isDir(directory).pipe(Effect.orDie))) continue
          discovered.set(directory, { directory, ...(index === 0 ? {} : { strategy: "git" }) })
        }
      }

      yield* db
        .transaction((tx) =>
          Effect.gen(function* () {
            for (const item of discovered.values()) {
              const insert = tx.insert(WorktreeTable).values({
                project_id: input.projectID,
                directory: AbsolutePath.make(item.directory),
                strategy: item.strategy ?? null,
              })
              if (item.strategy) {
                yield* insert
                  .onConflictDoUpdate({
                    target: [WorktreeTable.project_id, WorktreeTable.directory],
                    set: { strategy: item.strategy },
                    setWhere: isNull(WorktreeTable.strategy),
                  })
                  .run()
                  .pipe(Effect.orDie)
              } else {
                yield* insert.onConflictDoNothing().run().pipe(Effect.orDie)
              }
            }
            for (const item of removed) {
              yield* tx
                .delete(WorktreeTable)
                .where(
                  and(
                    eq(WorktreeTable.project_id, input.projectID),
                    eq(WorktreeTable.directory, item.directory),
                  ),
                )
                .run()
                .pipe(Effect.orDie)
            }
          }),
        )
        .pipe(Effect.orDie)
    })

    const list = ((input?: ProjectListInput) => {
      if (input) return listProject(input)
      return listLegacy()
    }) as Interface["list"]

    const create = ((input?: CreateInput | ProjectCreateInput) => {
      if (input && "projectID" in input) return createProject(input)
      return createLegacy(input)
    }) as Interface["create"]

    const remove = ((input: RemoveInput | ProjectRemoveInput) => {
      if ("projectID" in input) return removeProject(input)
      return removeLegacy(input)
    }) as Interface["remove"]

    return Service.of({ makeWorktreeInfo, createFromInfo, create, list, remove, refresh, reset })
  }),
)

export const node = LayerNode.make({
  service: Service,
  layer: layer,
  deps: [FSUtil.node, path, AppProcess.node, Git.node, Project.node, InstanceStore.node, Database.node],
})

export * as Worktree from "."
