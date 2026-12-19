import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { BackgroundJob as CoreBackgroundJob } from "@coderrupee/core/background-job"
import { toJobInfo } from "@coderrupee/core/job-info"
import { Job } from "@coderrupee/schema/job"
import { EventV2Bridge } from "@/event-v2-bridge"
import { Effect, Layer, Option } from "effect"

export {
  Service,
  type ExtendInput,
  type Info,
  type Interface,
  type StartInput,
  type Status,
  type WaitInput,
  type WaitResult,
} from "@coderrupee/core/background-job"

/** Shares one process-wide registry across instances so the v2 job routes and tools see the same jobs. */
const layer = Layer.effect(
  CoreBackgroundJob.Service,
  Effect.gen(function* () {
    const bridge = yield* Effect.serviceOption(EventV2Bridge.Service)
    return yield* CoreBackgroundJob.makeWith({
      onUpdate: (info) => {
        if (Option.isNone(bridge)) return Effect.void
        const projected = toJobInfo(info)
        return projected
          ? bridge.value.publish(Job.Event.Updated, { info: projected }).pipe(Effect.asVoid, Effect.ignore)
          : Effect.void
      },
    })
  }),
)

export const node = LayerNode.make({ service: CoreBackgroundJob.Service, layer, deps: [] })

export * as BackgroundJob from "./job"
