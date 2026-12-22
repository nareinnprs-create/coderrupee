import { Config } from "@/config/config"
import { GlobalBus, type GlobalEvent as GlobalBusEvent } from "@/bus/global"
import { EffectBridge } from "@/effect/bridge"
import { EventV2 } from "@coderrupee/core/event"
import { LocationServiceMap } from "@coderrupee/core/location-services"
import { ConfigSchema } from "@coderrupee/protocol/schema"
import { Installation } from "@/installation"
import { disposeAllInstancesAndEmitGlobalDisposed } from "@/server/global-lifecycle"
import { redactConfig, stripPreservedSecrets } from "@coderrupee/server/handlers/redact"
import { InstallationVersion } from "@coderrupee/core/installation/version"
import { UpdateHistory } from "@/installation/update-history"
import { Doctor } from "@/doctor"
import { Effect, Queue, RcMap } from "effect"
import * as Stream from "effect/Stream"
import { HttpServerResponse } from "effect/http"
import { HttpApiBuilder } from "effect/http-api"
import * as Sse from "effect/encoding/Sse"
import { RootHttpApi } from "../api"
import { GlobalUpgradeInput } from "../groups/global"

function eventData(data: unknown): Sse.Event {
  return {
    _tag: "Event",
    event: "message",
    id: undefined,
    data: JSON.stringify(data),
  }
}

function eventResponse() {
  return Effect.gen(function* () {
    yield* Effect.logInfo("global event connected")
    const events = Stream.callback<GlobalBusEvent>((queue) => {
      const handler = (event: GlobalBusEvent) => Queue.offerUnsafe(queue, event)
      return Effect.acquireRelease(
        Effect.sync(() => GlobalBus.on("event", handler)),
        () => Effect.sync(() => GlobalBus.off("event", handler)),
      )
    })
    const heartbeat = Stream.tick("10 seconds").pipe(
      Stream.drop(1),
      Stream.map(() => ({ payload: { id: EventV2.ID.create(), type: "server.heartbeat", properties: {} } })),
    )

    return HttpServerResponse.stream(
      Stream.make({ payload: { id: EventV2.ID.create(), type: "server.connected", properties: {} } }).pipe(
        Stream.concat(events.pipe(Stream.merge(heartbeat, { haltStrategy: "left" }))),
        Stream.map(eventData),
        Stream.pipeThroughChannel(Sse.encode()),
        Stream.encodeText,
        Stream.ensuring(Effect.logInfo("global event disconnected")),
      ),
      {
        contentType: "text/event-stream",
        headers: {
          "Cache-Control": "no-cache, no-transform",
          "X-Accel-Buffering": "no",
          "X-Content-Type-Options": "nosniff",
        },
      },
    )
  })
}

export const globalHandlers = HttpApiBuilder.group(RootHttpApi, "global", (handlers) =>
  Effect.gen(function* () {
    const config = yield* Config.Service
    const installation = yield* Installation.Service
    const bridge = yield* EffectBridge.make()

    const health = Effect.fn("GlobalHttpApi.health")(function* () {
      return { healthy: true as const, version: InstallationVersion }
    })

    const event = Effect.fn("GlobalHttpApi.event")(function* () {
      return yield* eventResponse()
    })

    const configGet = Effect.fn("GlobalHttpApi.configGet")(function* () {
      return redactConfig(yield* config.getGlobal())
    })

    const configUpdate = Effect.fn("GlobalHttpApi.configUpdate")(function* (ctx) {
      const result = yield* config.updateGlobal(stripPreservedSecrets(ctx.payload) as never)
      if (result.changed) {
        bridge.fork(disposeAllInstancesAndEmitGlobalDisposed({ swallowErrors: true }))
        const locations = yield* Effect.serviceOption(LocationServiceMap.Service)
        if (locations._tag === "Some") {
          const refs = Array.from(yield* RcMap.keys(locations.value.rcMap).pipe(Effect.orDie))
          yield* Effect.forEach(refs, (ref) => locations.value.invalidate(ref), { discard: true })
        }
        const events = yield* Effect.serviceOption(EventV2.Service)
        if (events._tag === "Some") {
          yield* events.value.publish(ConfigSchema.Event.Updated, {}).pipe(Effect.ignore)
        }
      }
      return redactConfig(result.info)
    })

    const dispose = Effect.fn("GlobalHttpApi.dispose")(function* () {
      yield* disposeAllInstancesAndEmitGlobalDisposed()
      return true
    })

    const upgrade = Effect.fn("GlobalHttpApi.upgrade")(function* (ctx: { payload: typeof GlobalUpgradeInput.Type }) {
      const method = yield* installation.method()
      if (method === "unknown") {
        return HttpServerResponse.jsonUnsafe(
          { success: false as const, error: "Unknown installation method" },
          { status: 400 },
        )
      }
      const target = ctx.payload.target
      const result = yield* installation.upgrade(method, target).pipe(
        Effect.as({ success: true as const, version: target }),
        Effect.catch((err) =>
          Effect.succeed({
            success: false as const,
            error: err instanceof Error ? err.message : String(err),
          }),
        ),
      )
      if (!result.success) return HttpServerResponse.jsonUnsafe(result, { status: 500 })
      UpdateHistory.record({
        fromVersion: InstallationVersion,
        toVersion: target,
        channel: UpdateHistory.currentChannel(),
      })
      GlobalBus.emit("event", {
        directory: "global",
        payload: {
          type: Installation.Event.Updated.type,
          properties: { version: target },
        },
      })
      return HttpServerResponse.jsonUnsafe(result)
    })

    const diagnostics = Effect.fn("GlobalHttpApi.diagnostics")(function* () {
      const keyring = yield* Effect.promise(() => Doctor.defaultKeyring())
      const doctor = yield* Effect.promise(() => Doctor.runChecks({
        context: { ...Doctor.defaultContext(), keyring },
      }))
      const credentials = keyring ? yield* Effect.promise(() => keyring.list().catch(() => ({}))) : {}
      const entries = yield* Effect.sync(() => UpdateHistory.read())
      return {
        version: InstallationVersion,
        channel: UpdateHistory.currentChannel(),
        keyring: { backend: keyring?.backend ?? "none", credentials: Object.keys(credentials).length },
        doctor: { checks: doctor.checks, ok: doctor.ok },
        history: entries,
      }
    })

    const rollback = Effect.fn("GlobalHttpApi.rollback")(function* () {
      const entry = UpdateHistory.last(UpdateHistory.read())
      if (!entry) return { success: false as const, error: "No update is available to roll back" }
      if (entry.fromVersion === InstallationVersion)
        return { success: false as const, error: `Version ${InstallationVersion} is already installed` }
      const method = yield* installation.method()
      if (method === "unknown") return { success: false as const, error: "Unknown installation method" }
      const result = yield* installation.upgrade(method, entry.fromVersion).pipe(
        Effect.as({ success: true as const, version: entry.fromVersion }),
        Effect.catch((err) => Effect.succeed({ success: false as const, error: err instanceof Error ? err.message : String(err) })),
      )
      if (!result.success) return result
      UpdateHistory.record({
        fromVersion: InstallationVersion,
        toVersion: result.version,
        channel: UpdateHistory.currentChannel(),
      })
      GlobalBus.emit("event", {
        directory: "global",
        payload: {
          type: Installation.Event.Updated.type,
          properties: { version: result.version },
        },
      })
      return result
    })

    return handlers
      .handle("health", health)
      .handleRaw("event", event)
      .handle("configGet", configGet)
      .handle("configUpdate", configUpdate)
      .handle("dispose", dispose)
      .handle("upgrade", upgrade)
      .handle("diagnostics", diagnostics)
      .handle("rollback", rollback)
  }),
)
