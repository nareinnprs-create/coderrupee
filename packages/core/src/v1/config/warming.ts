export * as ConfigWarmingV1 from "./warming"

import { Schema } from "effect"

export const Info = Schema.Struct({
  prompt: Schema.optional(Schema.String).annotate({
    description:
      "Prompt sent for keep-alive requests. Defaults to a no-op instruction that replies with exactly: OK",
  }),
  interval: Schema.optional(Schema.Union([Schema.Literal("auto"), Schema.DurationFromString])).annotate({
    description:
      'Idle time between keep-alive requests. Defaults to "auto", which pings at 90% of the model\'s cache lifetime, or every 4 minutes when the lifetime is unknown',
  }),
  duration: Schema.optional(Schema.DurationFromString).annotate({
    description: 'Time after the last active request to keep a session warm. Defaults to "30 minutes"',
  }),
})
export type Info = typeof Info.Type

export const Warming = Schema.Union([Schema.Boolean, Info]).annotate({
  description:
    "Keep the provider's prompt cache warm after each request so the next request in the session starts faster. Set to true for the defaults, or an object to configure timing",
})
export type Warming = typeof Warming.Type
