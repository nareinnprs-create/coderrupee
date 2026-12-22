export * as Watcher from "./watcher"

// @parcel/watcher does not publish type declarations for the /wrapper subpath export.
// @ts-ignore
import { createWrapper } from "@parcel/watcher/wrapper"
import type ParcelWatcher from "@parcel/watcher"
import { makeLocationNode } from "../effect/app-node"
import { Cause, Context, Effect, Layer, Schema } from "effect"
import { FileSystemWatcher } from "@coderrupee/schema/filesystem-watcher"
import { FileSystem } from "@coderrupee/schema/filesystem"
import path from "path"
import { stat } from "node:fs/promises"
import { Config } from "../config"
import { EventV2 } from "../event"
import { Flag } from "../flag/flag"
import { FSUtil } from "../fs-util"
import { Git } from "../git"
import { Location } from "../location"
import { lazy } from "../util/lazy"
import { Ignore } from "./ignore"
import { Protected } from "./protected"

declare const CODERRUPEE_LIBC: string | undefined

const SUBSCRIBE_TIMEOUT_MS = 10_000
const WATCH_TTL_MS = 24 * 60 * 60 * 1000
const WATCH_POLL_MS = 200

export const Event = FileSystemWatcher.Event

export class WatchError extends Schema.TaggedError<WatchError>()("Watcher.WatchError", {
  path: Schema.String,
  message: Schema.String,
}) {}

const watcher = lazy((): typeof import("@parcel/watcher") | undefined => {
  try {
    const libc = typeof CODERRUPEE_LIBC === "undefined" ? undefined : CODERRUPEE_LIBC
    const binding = require(
      `@parcel/watcher-${process.platform}-${process.arch}${process.platform === "linux" ? `-${libc || "glibc"}` : ""}`,
    )
    return createWrapper(binding) as typeof import("@parcel/watcher")
  } catch {
    return
  }
})

function getBackend() {
  if (process.platform === "win32") return "windows"
  if (process.platform === "darwin") return "fs-events"
  if (process.platform === "linux") return "inotify"
}

function protecteds(dir: string) {
  return Protected.paths().filter((item) => {
    const relative = path.relative(dir, item)
    return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative)
  })
}

export const hasNativeBinding = () => !!watcher()

export interface Interface {
  readonly watch: (input: { path: string }) => Effect.Effect<void, WatchError>
  readonly unwatch: (input: { path: string }) => Effect.Effect<void>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/v2/FileWatcher") {}

const statKey = async (file: string) => {
  try {
    const info = await stat(file)
    return info.isDirectory() ? `dir:${info.mtimeMs}` : `file:${info.mtimeMs}:${info.size}`
  } catch {
    return "missing"
  }
}

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const location = yield* Location.Service
    const events = yield* EventV2.Service
    const context = yield* Effect.context()
    const runFork = Effect.runForkWith(context)
    const watches = new Map<string, { timer: ReturnType<typeof setInterval>; state: string; expiresAt: number }>()

    const clearWatch = (file: string) => {
      const entry = watches.get(file)
      if (!entry) return
      clearInterval(entry.timer)
      watches.delete(file)
    }
    const absoluteFor = (input: string) => {
      const target = path.resolve(location.directory, input)
      if (!FSUtil.contains(location.directory, target)) return undefined
      return target
    }
    const watch = Effect.fn("Watcher.watch")(function* (input: { path: string }) {
      const file = absoluteFor(input.path)
      if (!file) return yield* new WatchError({ path: input.path, message: "Path escapes the location" })
      clearWatch(file)
      const initial = yield* Effect.promise(() => statKey(file))
      const timer = setInterval(() => {
        const entry = watches.get(file)
        if (!entry) return
        if (Date.now() > entry.expiresAt) {
          clearWatch(file)
          return
        }
        void statKey(file).then((next) => {
          const current = watches.get(file)
          if (!current || next === current.state) return
          const kind = current.state === "missing" ? "add" : next === "missing" ? "unlink" : "change"
          current.state = next
          runFork(events.publish(FileSystem.Event.Changed, { file, event: kind }).pipe(Effect.ignore))
          runFork(events.publish(Event.Updated, { file, event: kind }).pipe(Effect.ignore))
        })
      }, WATCH_POLL_MS)
      timer.unref?.()
      watches.set(file, { timer, state: initial, expiresAt: Date.now() + WATCH_TTL_MS })
    })
    const unwatch = Effect.fn("Watcher.unwatch")(function* (input: { path: string }) {
      const file = absoluteFor(input.path)
      if (file) clearWatch(file)
    })
    yield* Effect.addFinalizer(() =>
      Effect.sync(() => {
        for (const file of [...watches.keys()]) clearWatch(file)
      }),
    )
    const service = Service.of({ watch, unwatch })

    if (yield* Flag.CODERRUPEE_EXPERIMENTAL_DISABLE_FILEWATCHER) return service

    const backend = getBackend()
    if (!backend) {
      yield* Effect.logError("watcher backend not supported", {
        directory: location.directory,
        platform: process.platform,
      })
      return service
    }

    const w = watcher()
    if (!w) return service

    yield* Effect.logInfo("watcher backend", { directory: location.directory, platform: process.platform, backend })
    const fs = yield* FSUtil.Service
    const git = yield* Git.Service
    const subscriptions: ParcelWatcher.AsyncSubscription[] = []
    yield* Effect.addFinalizer(() =>
      Effect.promise(() => Promise.allSettled(subscriptions.map((subscription) => subscription.unsubscribe()))),
    )

    const callback: ParcelWatcher.SubscribeCallback = (_error, updates) => {
      for (const update of updates) {
        const kind = update.type === "create" ? "add" : update.type === "update" ? "change" : "unlink"
        runFork(events.publish(Event.Updated, { file: update.path, event: kind }))
        runFork(events.publish(FileSystem.Event.Changed, { file: update.path, event: kind }))
      }
    }

    const subscribe = (directory: string, ignore: string[]) => {
      const pending = w.subscribe(directory, callback, { ignore, backend })
      return Effect.promise(() => pending).pipe(
        Effect.tap((subscription) => Effect.sync(() => subscriptions.push(subscription))),
        Effect.timeout(SUBSCRIBE_TIMEOUT_MS),
        Effect.catchCause((cause) => {
          pending.then((subscription) => subscription.unsubscribe()).catch(() => {})
          return Effect.logError("failed to subscribe", { directory, cause: Cause.pretty(cause) })
        }),
      )
    }

    const config = (yield* (yield* Config.Service).entries())
      .filter((entry): entry is Config.Document => entry.type === "document")
      .flatMap((item) => item.info.watcher?.ignore ?? [])
    if (location.vcs && (yield* Flag.CODERRUPEE_EXPERIMENTAL_FILEWATCHER)) {
      yield* Effect.forkScoped(
        subscribe(location.directory, [...Ignore.PATTERNS, ...config, ...protecteds(location.directory)]),
      )
    }

    if (location.vcs?.type === "git") {
      const resolved = (yield* git.repo.discover(location.directory))?.gitDirectory
      const vcs = resolved ? yield* fs.realPath(resolved).pipe(Effect.catch(() => Effect.succeed(resolved))) : undefined
      if (vcs && !config.includes(".git") && !config.includes(vcs) && (!resolved || !config.includes(resolved))) {
        const ignore = (yield* fs.readDirectoryEntries(vcs).pipe(Effect.catch(() => Effect.succeed([])))).flatMap(
          (entry) => (entry.name === "HEAD" ? [] : [entry.name]),
        )
        yield* Effect.forkScoped(subscribe(vcs, ignore))
      }
    }

    return service
  }).pipe(
    Effect.catchCause((cause) => {
      return Effect.logError("failed to init watcher service", { cause: Cause.pretty(cause) }).pipe(
        Effect.as(
          Service.of({
            watch: () => Effect.void,
            unwatch: () => Effect.void,
          }),
        ),
      )
    }),
  ),
)

export const node = makeLocationNode({
  service: Service,
  layer,
  deps: [FSUtil.node, Location.node, Config.node, Git.node, EventV2.node],
})
