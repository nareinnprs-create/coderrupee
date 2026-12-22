import { Shell } from "@coderrupee/core/shell"
import { Location } from "@coderrupee/core/location"
import { LocationServiceMap } from "@coderrupee/core/location-services"
import { ConfigV1 } from "@coderrupee/core/v1/config/config"
import { EventV2, setOpenCodeEventAliases } from "@coderrupee/core/event"
import { ConfigSchema } from "@coderrupee/protocol/schema"
import { InvalidRequestError, ServiceUnavailableError } from "@coderrupee/protocol/errors"
import { InstanceStore } from "@/project/instance-store"
import { Config } from "@/config/config"
import { ConfigParse } from "@/config/parse"
import { ConfigV2Compat } from "@/config/v2-compat"
import { disposeAllInstancesAndEmitGlobalDisposed } from "@/server/global-lifecycle"
import { isRecord } from "@/util/record"
import { Cause, Effect, Exit, RcMap } from "effect"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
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
  handlers
    .handle("config.get", () =>
      Effect.gen(function* () {
        const location = yield* Location.Service
        const instances = yield* InstanceStore.Service
        return yield* instances.provide(
          { directory: location.directory },
          Effect.flatMap(Config.Service, (config) =>
            Effect.map(config.get(), (info) => [{ type: "document" as const, info }]),
          ),
        )
      }),
    )
    .handle("config.shells", () => Effect.promise(() => Shell.list()))
    .handle("config.update", (ctx) =>
      Effect.gen(function* () {
        const location = yield* Location.Service
        const config = yield* Config.Service
        const events = yield* EventV2.Service
        const locations = yield* LocationServiceMap.Service
        const payload: Record<string, unknown> = { ...ctx.payload }

        if (payload.providers !== undefined) {
          const raw = payload.providers
          const converted = ConfigV2Compat.providersToV1(raw)
          delete payload.providers
          if (converted && Object.keys(converted).length) {
            const existing = isRecord(payload.provider) ? payload.provider : {}
            payload.provider = { ...converted, ...existing }
          }
          if (isRecord(raw)) {
            const disabled = Object.entries(raw).flatMap(([id, value]) =>
              isRecord(value) && value.disabled === true ? [id] : [],
            )
            if (disabled.length) {
              const previous = Array.isArray(payload.disabled_providers)
                ? payload.disabled_providers.filter((item): item is string => typeof item === "string")
                : []
              payload.disabled_providers = [...new Set([...previous, ...disabled])]
            }
          }
        }

        const info = yield* Effect.try({
          try: () => {
            const lowered = ConfigV2Compat.lower(payload, "config.update")
            return ConfigParse.schema(ConfigV1.Info, lowered.value, "config.update")
          },
          catch: (error) => new InvalidRequestError({ message: configErrorMessage(error), field: "config" }),
        })

        const exit = yield* Effect.exit(config.updateGlobal(info))
        if (Exit.isFailure(exit)) {
          const error = Cause.squash(exit.cause)
          if (isConfigError(error)) {
            return yield* new InvalidRequestError({ message: configErrorMessage(error), field: "config" })
          }
          return yield* new ServiceUnavailableError({ message: configErrorMessage(error), service: "config" })
        }
        if (!exit.value.changed) return HttpApiSchema.NoContent.make()

        if (typeof info.experimental?.opencode_event_aliases === "boolean") {
          setOpenCodeEventAliases(info.experimental.opencode_event_aliases)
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
    ),
)
