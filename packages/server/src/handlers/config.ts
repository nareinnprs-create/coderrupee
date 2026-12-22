import { Config } from "@coderrupee/core/config"
import { EventV2 } from "@coderrupee/core/event"
import { Global } from "@coderrupee/core/global"
import { Location } from "@coderrupee/core/location"
import { LocationServiceMap } from "@coderrupee/core/location-services"
import { Shell } from "@coderrupee/core/shell"
import { ConfigSchema } from "@coderrupee/protocol/schema"
import { InvalidRequestError, ServiceUnavailableError } from "@coderrupee/protocol/errors"
import { Effect, RcMap } from "effect"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import { existsSync } from "node:fs"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import { Api } from "../api"
import { redactConfig, stripPreservedSecrets } from "./redact"

export const ConfigHandler = HttpApiBuilder.group(Api, "server.config", (handlers) =>
  Effect.gen(function* () {
    const events = yield* EventV2.Service
    const locations = yield* LocationServiceMap.Service

    const invalidate = Effect.fn(function* () {
      const location = yield* Location.Service
      const keys = Array.from(yield* RcMap.keys(locations.rcMap).pipe(Effect.orDie))
      const currentRef = Location.Ref.make({ directory: location.directory, workspaceID: location.workspaceID })
      const refs = keys.some(
        (ref) => ref.directory === currentRef.directory && ref.workspaceID === currentRef.workspaceID,
      )
        ? keys
        : [...keys, currentRef]
      yield* Effect.forEach(refs, (ref) => locations.invalidate(ref), { discard: true })
    })

    return handlers
      .handle("config.get", () =>
        Effect.gen(function* () {
          const config = yield* Config.Service
          const entries = yield* config.entries()
          return entries.map((entry) =>
            entry.type === "document"
              ? { type: "document" as const, path: entry.path, info: redactConfig(entry.info) }
              : { type: "directory" as const, directory: entry.path, info: {} },
          )
        }),
      )
      .handle("config.shells", () => Effect.promise(() => Shell.list()))
      .handle("config.update", (ctx) =>
        Effect.gen(function* () {
          const dir = Global.Path.config
          const candidates = ["coderrupee.jsonc", "coderrupee.json", "config.json"]
          const existing = candidates.find((file) => existsSync(path.join(dir, file)))
          const file = path.join(dir, existing ?? "coderrupee.jsonc")
          const current = yield* Effect.tryPromise({
            try: () => readFile(file, "utf8"),
            catch: (error) => error as Error,
          }).pipe(Effect.orElseSucceed(() => ""))
          const before = current.trim() ? current : "{}"
          const parsed = yield* Effect.try({
            try: () => Config.parseJsonc(before),
            catch: () =>
              new InvalidRequestError({ message: `Existing config file is not valid JSONC: ${file}`, field: "config" }),
          })
          if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
            return yield* new InvalidRequestError({
              message: `Existing config file is not a JSON object: ${file}`,
              field: "config",
            })
          }
          const patch = Config.canonicalizePatch(stripPreservedSecrets(ctx.payload), parsed)
          let base = before
          if (Object.hasOwn(patch, "provider")) {
            const migration = Config.migrateProvidersPatch(parsed)
            if (migration) base = Config.patchJsonc(before, migration)
          }
          const updated = Config.patchJsonc(base, patch)
          const merged = yield* Effect.try({
            try: () => Config.parseJsonc(updated),
            catch: () => new InvalidRequestError({ message: "Config patch produced invalid JSONC", field: "config" }),
          })
          if (!Config.validateConfig(merged)) {
            return yield* new InvalidRequestError({ message: "Invalid configuration", field: "config" })
          }
          yield* Effect.tryPromise({
            try: async () => {
              await mkdir(dir, { recursive: true })
              await writeFile(file, updated)
            },
            catch: (error) =>
              new ServiceUnavailableError({
                message: `Failed to write config: ${error instanceof Error ? error.message : String(error)}`,
                service: "config",
              }),
          })
          yield* invalidate()
          yield* events.publish(ConfigSchema.Event.Updated, {}).pipe(Effect.ignore)
          return HttpApiSchema.NoContent.make()
        }),
      )
  }),
)
