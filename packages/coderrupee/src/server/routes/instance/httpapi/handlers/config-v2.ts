import { Shell } from "@coderrupee/core/shell"
import { Location } from "@coderrupee/core/location"
import { LocationServiceMap } from "@coderrupee/core/location-services"
import { EventV2, setOpenCodeEventAliases } from "@coderrupee/core/event"
import { ConfigSchema } from "@coderrupee/protocol/schema"
import { InvalidRequestError, ServiceUnavailableError } from "@coderrupee/protocol/errors"
import { redactConfig, stripPreservedSecrets } from "@coderrupee/server/handlers/redact"
import { InstanceStore } from "@/project/instance-store"
import { Config } from "@/config/config"
import { disposeAllInstancesAndEmitGlobalDisposed } from "@/server/global-lifecycle"
import { isRecord } from "@/util/record"
import { Cause, Effect, Exit, RcMap, Scope } from "effect"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import * as Stream from "effect/Stream"
import { ServerApi as Api } from "../api"

function configErrorMessage(error: unknown) {
  if (isRecord(error) && isRecord(error.data)) {
    const data = error.data
    const lines = (Array.isArray(data.issues) ? data.issues : []).flatMap((issue) => {
      if (!isRecord(issue)) return []
      const path = Array.isArray(issue.path) ? issue.path.map(String).join(".") : ""
      const message = typeof issue.message === "string" ? issue.message : "Invalid value"
      return [path ? `${path}: ${message}` : message]
    })
    if (typeof data.message === "string" && data.message) lines.unshift(data.message)
    if (lines.length) return lines.join("; ")
  }
  return error instanceof Error ? error.message : String(error)
}

function isConfigError(error: unknown) {
  return (
    isRecord(error) &&
    (error.name === "ConfigInvalidError" || error.name === "ConfigJsonError" || error.name === "ConfigFrontmatterError")
  )
}

// The renderer reads the config documents and the shells available on the machine.
// Config is listed in the location services but still reads InstanceState, so the handler
// needs the location (from LocationMiddleware) *and* an instance for that directory.
export const configV2Handlers = HttpApiBuilder.group(Api, "server.config", (handlers) =>
  Effect.gen(function* () {
    const events = yield* EventV2.Service
    const configSvc = yield* Config.Service
    const scope = yield* Scope.Scope
    // Any config write that publishes config.updated (including /api/experimental/config)
    // clears the global config cache and disposes stale V1 instances. V2 location caches
    // are invalidated by the writers.
    yield* events
      .subscribe(ConfigSchema.Event.Updated)
      .pipe(
        Stream.runForEach(() =>
          Effect.gen(function* () {
            yield* configSvc.invalidate().pipe(Effect.ignore)
            yield* disposeAllInstancesAndEmitGlobalDisposed({ swallowErrors: true })
          }),
        ),
        Effect.catchCause((cause) => Effect.logWarning("config reload disposal failed", { cause })),
        Effect.forkScoped,
      )
    return handlers
      .handle("config.get", () =>
        Effect.gen(function* () {
          const location = yield* Location.Service
          const instances = yield* InstanceStore.Service
          return yield* instances.provide(
            { directory: location.directory },
            Effect.flatMap(Config.Service, (config) =>
              Effect.map(config.get(), (info) => [{ type: "document" as const, info: redactConfig(info) }]),
            ),
          )
        }),
      )
      .handle("config.shells", () => Effect.promise(() => Shell.list()))
      .handle("config.update", (ctx) =>
        Effect.gen(function* () {
          const location = yield* Location.Service
          const config = yield* Config.Service
          const locations = yield* LocationServiceMap.Service
          const payload = stripPreservedSecrets(ctx.payload) as Record<string, unknown>

          const exit = yield* Effect.exit(config.updateGlobal(payload))
          if (Exit.isFailure(exit)) {
            const error = Cause.squash(exit.cause)
            if (isConfigError(error)) {
              return yield* new InvalidRequestError({ message: configErrorMessage(error), field: "config" })
            }
            return yield* new ServiceUnavailableError({ message: configErrorMessage(error), service: "config" })
          }
          if (!exit.value.changed) return HttpApiSchema.NoContent.make()

          if (typeof payload.experimental === "object" && payload.experimental !== null && !Array.isArray(payload.experimental)) {
            const experimental = payload.experimental as Record<string, unknown>
            const value =
              typeof experimental.coderrupee_event_aliases === "boolean"
                ? experimental.coderrupee_event_aliases
                : experimental.opencode_event_aliases
            if (typeof value === "boolean") setOpenCodeEventAliases(value)
          }
          yield* disposeAllInstancesAndEmitGlobalDisposed({ swallowErrors: true })
          const refs = Array.from(yield* RcMap.keys(locations.rcMap).pipe(Effect.orDie))
          const current = Location.Ref.make({ directory: location.directory, workspaceID: location.workspaceID })
          const all = refs.some((ref) => ref.directory === current.directory && ref.workspaceID === current.workspaceID)
            ? refs
            : [...refs, current]
          yield* Effect.forEach(all, (ref) => locations.invalidate(ref), { discard: true })
          yield* events.publish(ConfigSchema.Event.Updated, {}).pipe(Effect.ignore)
          return HttpApiSchema.NoContent.make()
        }),
      )
  }),
)
