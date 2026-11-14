export * as Warming from "./warming"

import { Cause, Clock, Context, Duration, Effect, FiberMap, Layer, Stream } from "effect"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { ConfigWarmingV1 } from "@coderrupee/core/v1/config/warming"
import { SessionV1 } from "@coderrupee/core/v1/session"
import { LLMEvent, StepFinish, Usage } from "@coderrupee/llm"
import { Agent } from "@/agent/agent"
import { Config } from "@/config/config"
import type { Provider } from "@/provider/provider"
import { Session } from "./session"
import { SessionRunState } from "./run-state"
import { LLM } from "./llm"
import { MessageV2 } from "./message-v2"
import { SessionID } from "./schema"

// ---------------------------------------------------------------------------
// Decision logic (pure, unit-tested) - ported from upstream opencode warming
// plugin at df54d0cddf. "auto" pings at 90% of the model's cache lifetime so
// the ping lands before the cache expires; an explicit interval must be
// positive and shorter than the warming duration.
// ---------------------------------------------------------------------------

export const defaults = {
  prompt: "This is a keep-alive request. Do not perform any work or use tools. Reply with exactly: OK",
  interval: "auto" as "auto" | Duration.Duration,
  duration: Duration.minutes(30),
}

export type Settings = {
  readonly prompt: string
  readonly interval: Duration.Duration
  readonly duration: Duration.Duration
  readonly ttl: Duration.Duration
}

/** Whether a session is warmed after a request, and why not. */
export type Decision =
  | { readonly _tag: "Warm"; readonly settings: Settings }
  | { readonly _tag: "Off" }
  | { readonly _tag: "CacheOutlivesWindow" }
  | { readonly _tag: "InvalidInterval"; readonly interval: Duration.Duration; readonly duration: Duration.Duration }

const fallbackInterval = Duration.minutes(4)
const fallbackTTL = Duration.minutes(5)

const units = { ms: 1, s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 } as const

/** Parses a provider cache TTL like "5m" or "1h". */
export function parseTTL(ttl: string | undefined): Duration.Duration | undefined {
  const match = ttl?.match(/^([\d.]+)(ms|s|m|h|d)$/)
  return match ? Duration.millis(Number(match[1]) * units[match[2] as keyof typeof units]) : undefined
}

export function decide(config: ConfigWarmingV1.Warming | undefined, cacheTTL?: string): Decision {
  if (!config) return { _tag: "Off" }
  const base = typeof config === "object" ? config : {}
  const prompt = base.prompt ?? defaults.prompt
  const intervalSetting = base.interval ?? defaults.interval
  const duration = base.duration ?? defaults.duration
  // The model catalog can carry a cache ttl; unknown today, wired for when the
  // provider schema exposes it.
  const ttl = parseTTL(cacheTTL)
  const interval = intervalSetting === "auto" ? (ttl ? Duration.times(ttl, 0.9) : fallbackInterval) : intervalSetting
  if (intervalSetting === "auto" && Duration.isFinite(duration) && Duration.isGreaterThanOrEqualTo(interval, duration))
    return { _tag: "CacheOutlivesWindow" }
  const valid =
    Duration.isFinite(duration) &&
    Duration.isGreaterThan(interval, Duration.zero) &&
    Duration.isLessThan(interval, duration)
  if (valid)
    return {
      _tag: "Warm",
      settings: { prompt, interval, duration, ttl: ttl ?? Duration.max(fallbackTTL, interval) },
    }
  return { _tag: "InvalidInterval", interval, duration }
}

// ---------------------------------------------------------------------------
// Service: one owned keep-alive loop per session
// ---------------------------------------------------------------------------

export interface Interface {
  /** Called after a real request completes; re-arms or stops the session's loop. */
  readonly touch: (input: { sessionID: SessionID; model: Provider.Model }) => Effect.Effect<void>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/Warming") {}

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const config = yield* Config.Service
    const runState = yield* SessionRunState.Service
    const llm = yield* LLM.Service
    const session = yield* Session.Service
    const agents = yield* Agent.Service

    const loops = yield* FiberMap.make<SessionID>()

    // Headless keep-alive request: replays the session history plus the
    // keep-alive prompt through LLM.Service.stream so no visible session
    // messages are created. Returns whether the ping wrote more cache than it
    // read (a miss that would keep paying to rebuild).
    const ping = Effect.fn("Warming.ping")(function* (
      sessionID: SessionID,
      settings: Settings,
      model: Provider.Model,
    ) {
      const agent = yield* agents.get(yield* agents.defaultAgent())
      const msgs = yield* session.messages({ sessionID }).pipe(Effect.orElseSucceed(() => []))
      const lastUser = [...msgs].reverse().find((m) => m.info.role === "user")
      if (!lastUser) return undefined
      const modelMsgs = yield* MessageV2.toModelMessagesEffect(msgs, model).pipe(
        Effect.orElseSucceed(() => []),
      )
      const events = yield* llm
        .stream({
          user: lastUser.info as SessionV1.User,
          sessionID,
          model,
          agent,
          system: [],
          tools: {},
          retries: 0,
          messages: [{ role: "user" as const, content: settings.prompt }, ...modelMsgs],
        })
        .pipe(Stream.runCollect, Effect.orDie)
      const end = [...events].findLast((e) => LLMEvent.is.finish(e) || LLMEvent.is.stepFinish(e))
      if (!end) return undefined
      const finished = end as StepFinish
      const usage = Session.getUsage({
        model,
        usage: finished.usage ?? new Usage({}),
        metadata: finished.providerMetadata,
      })
      return usage.tokens.cache.read < usage.tokens.cache.write
    })

    // The interval counts from when the latest request or ping was sent, since
    // that is when the cache's lifetime starts. A ping during a running request
    // would compete with it, so the loop exits instead; the request's own
    // step-finish re-arms a fresh loop.
    const warm = (sessionID: SessionID, settings: Settings, model: Provider.Model, sent: number) =>
      Effect.gen(function* () {
        const expires = sent + Duration.toMillis(settings.duration)
        while (true) {
          const due = Math.min(sent + Duration.toMillis(settings.interval), expires)
          yield* Effect.sleep(Duration.millis(due - (yield* Clock.currentTimeMillis)))
          const now = yield* Clock.currentTimeMillis
          if (now >= expires) return
          const idle = yield* runState.assertNotBusy(sessionID).pipe(Effect.isSuccess)
          if (!idle) return
          sent = yield* Clock.currentTimeMillis
          yield* Effect.logInfo("warming session", { sessionID })
          // shortcut: the ping sends empty tools/system, so providers that key caches on the exact
          // request prefix will report a miss and stop the loop; upgrade when requests carry context tags
          const miss = yield* ping(sessionID, settings, model).pipe(
            Effect.catchCause((cause) =>
              Cause.hasInterruptsOnly(cause)
                ? Effect.failCause(cause)
                : Effect.logWarning("failed to warm session", { sessionID, cause }).pipe(Effect.as(undefined)),
            ),
          )
          if (miss === true)
            return yield* Effect.logInfo("stopped warming session after a cache miss", { sessionID })
        }
      })

    const touch = Effect.fn("Warming.touch")(function* (input: { sessionID: SessionID; model: Provider.Model }) {
      const cfg = yield* config.get()
      const decision = decide(cfg.warming)
      const stop = FiberMap.remove(loops, input.sessionID)
      switch (decision._tag) {
        case "Warm":
          // Replacing the loop restarts the interval and the window, and cancels a ping in flight.
          yield* FiberMap.run(
            loops,
            input.sessionID,
            warm(input.sessionID, decision.settings, input.model, yield* Clock.currentTimeMillis),
          )
          return
        case "Off":
        case "CacheOutlivesWindow":
          return yield* stop
        case "InvalidInterval":
          yield* Effect.logWarning("warming interval must be positive and shorter than a finite duration", {
            sessionID: input.sessionID,
            interval: decision.interval,
            duration: decision.duration,
          })
          return yield* stop
      }
    })

    return { touch }
  }),
)

export const node = LayerNode.make({
  service: Service,
  layer,
  deps: [Config.node, SessionRunState.node, LLM.node, Session.node, Agent.node],
})
