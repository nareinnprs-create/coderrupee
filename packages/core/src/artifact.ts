export * as ArtifactStore from "./artifact"

import { Artifact } from "@coderrupee/schema/artifact"
import { Context, Effect, Layer, Schema } from "effect"
import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises"
import path from "node:path"

const MANIFEST = ".artifact.json"

export class NotFoundError extends Schema.TaggedError<NotFoundError>()("ArtifactNotFoundError", {
  artifactID: Schema.String,
  message: Schema.String,
}, { httpApiStatus: 404 }) {}

const root = (directory: string) => path.join(directory, ".coderrupee", "artifacts")
const dirFor = (directory: string, id: Artifact.ID) => path.join(root(directory), id)
const manifestFor = (directory: string, id: Artifact.ID) => path.join(dirFor(directory, id), MANIFEST)

const safeRelative = (value: string) => {
  const normalized = value.replaceAll("\\", "/")
  if (!normalized || normalized.startsWith("/") || /^[A-Za-z]:/.test(normalized)) throw new Error("Invalid artifact path")
  const segments = normalized.split("/").filter((part) => part.length > 0 && part !== ".")
  if (segments.some((part) => part === "..")) throw new Error("Invalid artifact path")
  return segments.join("/")
}

const entryFor = (input: Artifact.CreateInput | Artifact.UpdateInput) => safeRelative(input.entry ?? "index.html")

const readManifest = (directory: string, id: Artifact.ID) =>
  Effect.tryPromise({
    try: async () => {
      const raw = await readFile(manifestFor(directory, id), "utf8")
      return Schema.decodeUnknownSync(Artifact.Info)(JSON.parse(raw))
    },
    catch: () => new NotFoundError({ artifactID: id, message: `Artifact not found: ${id}` }),
  })

const readFiles = (directory: string, id: Artifact.ID) =>
  Effect.tryPromise({
    try: async () => {
      const base = dirFor(directory, id)
      const files: Record<string, string> = {}
      const omitted: Record<string, number> = {}
      const walk = async (dir: string, prefix: string) => {
        const entries = await readdir(dir, { withFileTypes: true })
        for (const entry of entries) {
          if (prefix === "" && entry.name === MANIFEST) continue
          const full = path.join(dir, entry.name)
          const relative = prefix ? `${prefix}/${entry.name}` : entry.name
          if (entry.isDirectory()) {
            await walk(full, relative)
            continue
          }
          const info = await stat(full)
          if (info.size > 1024 * 1024) {
            omitted[relative] = info.size
            continue
          }
          try {
            files[relative] = await readFile(full, "utf8")
          } catch {
            omitted[relative] = info.size
          }
        }
      }
      await walk(base, "")
      return { files, omitted }
    },
    catch: () => new NotFoundError({ artifactID: id, message: `Artifact not found: ${id}` }),
  })

const writeFiles = async (directory: string, id: Artifact.ID, files: Record<string, string>) => {
  const base = dirFor(directory, id)
  await mkdir(base, { recursive: true })
  for (const [key, content] of Object.entries(files)) {
    const relative = safeRelative(key)
    const target = path.join(base, relative)
    await mkdir(path.dirname(target), { recursive: true })
    await writeFile(target, content)
  }
}

const writeManifest = async (directory: string, info: Artifact.Info) => {
  await mkdir(dirFor(directory, info.id), { recursive: true })
  await writeFile(manifestFor(directory, info.id), JSON.stringify(info, null, 2))
}

export const providers = (): ReadonlyArray<Artifact.Provider> => [
  {
    id: Artifact.ProviderID.make("local"),
    name: "Local",
    capabilities: ["static", "spa"],
    audiences: ["local", "private", "public"],
    defaultAudience: "local",
    default: true,
  },
]

export const list = Effect.fn("ArtifactStore.list")(function* (
  directory: string,
  filter?: { sessionID?: string; provider?: string },
) {
  const base = root(directory)
  const entries = yield* Effect.tryPromise({
    try: () => readdir(base, { withFileTypes: true }),
    catch: () => [] as const,
  }).pipe(Effect.catch(() => Effect.succeed([])))
  const infos: Artifact.Info[] = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const id = entry.name as Artifact.ID
    const info = yield* readManifest(directory, id).pipe(Effect.catch(() => Effect.succeed(undefined)))
    if (!info) continue
    if (filter?.sessionID && info.sessionID !== filter.sessionID) continue
    if (filter?.provider && info.provider !== filter.provider) continue
    infos.push(info)
  }
  return infos.sort((a, b) => b.time.created - a.time.created)
})

export const get = Effect.fn("ArtifactStore.get")(function* (directory: string, id: Artifact.ID) {
  const info = yield* readManifest(directory, id)
  const { files, omitted } = yield* readFiles(directory, id)
  return Artifact.Content.make({ info, files, omitted, source: "live" })
})

export const create = Effect.fn("ArtifactStore.create")(function* (directory: string, input: Artifact.CreateInput) {
  const id = Artifact.ID.create()
  const now = Date.now()
  const entry = entryFor(input)
  const info = Artifact.Info.make({
    id,
    provider: input.provider ?? Artifact.ProviderID.make("local"),
    ...(input.sessionID === undefined ? {} : { sessionID: input.sessionID }),
    title: input.title,
    entry,
    url: `/api/experimental/artifacts/${id}/view/${entry}`,
    visibility: input.visibility ?? "local",
    time: { created: now, updated: now },
  })
  yield* Effect.tryPromise({
    try: async () => {
      await writeFiles(directory, id, input.files)
      await writeManifest(directory, info)
    },
    catch: (error) => error as Error,
  })
  return info
})

export const update = Effect.fn("ArtifactStore.update")(function* (
  directory: string,
  id: Artifact.ID,
  input: Artifact.UpdateInput,
) {
  const current = yield* readManifest(directory, id)
  const entry = input.entry === undefined ? current.entry : entryFor(input)
  const next = Artifact.Info.make({
    ...current,
    title: input.title ?? current.title,
    entry,
    url: `/api/experimental/artifacts/${id}/view/${entry}`,
    ...(input.visibility === undefined ? {} : { visibility: input.visibility }),
    ...(input.sessionID === undefined ? {} : { sessionID: input.sessionID }),
    time: { created: current.time.created, updated: Date.now() },
  })
  yield* Effect.tryPromise({
    try: async () => {
      const base = dirFor(directory, id)
      await rm(base, { recursive: true, force: true })
      await writeFiles(directory, id, input.files)
      await writeManifest(directory, next)
    },
    catch: (error) => error as Error,
  })
  return next
})

export const remove = Effect.fn("ArtifactStore.remove")(function* (directory: string, id: Artifact.ID) {
  const exists = yield* Effect.tryPromise({
    try: async () => {
      await stat(manifestFor(directory, id))
      return true
    },
    catch: () => false,
  })
  if (!exists) return false
  yield* Effect.tryPromise({
    try: () => rm(dirFor(directory, id), { recursive: true, force: true }),
    catch: (error) => error as Error,
  })
  return true
})

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".pdf": "application/pdf",
  ".wasm": "application/wasm",
}

export const view = Effect.fn("ArtifactStore.view")(function* (
  directory: string,
  id: Artifact.ID,
  file?: string,
) {
  const info = yield* readManifest(directory, id)
  const relative = safeRelative(file && file.length > 0 ? file : info.entry)
  const base = dirFor(directory, id)
  const target = path.resolve(base, relative)
  if (!target.startsWith(path.resolve(base) + path.sep)) throw new Error("Invalid artifact path")
  return yield* Effect.tryPromise({
    try: async () => {
      const bytes = new Uint8Array(await readFile(target))
      return {
        bytes,
        mime: MIME[path.extname(target).toLowerCase()] ?? "application/octet-stream",
      }
    },
    catch: () => new NotFoundError({ artifactID: id, message: `Artifact file not found: ${relative}` }),
  })
})

export interface Interface {
  readonly list: typeof list
  readonly get: typeof get
  readonly create: typeof create
  readonly update: typeof update
  readonly remove: typeof remove
  readonly view: typeof view
  readonly providers: typeof providers
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/ArtifactStore") {}

export const node = {
  service: Service,
  layer: Layer.succeed(
    Service,
    Service.of({ list, get, create, update, remove, view, providers }),
  ),
} as const
