export * as Job from "./job"

import type { Job as JobSchema } from "@coderrupee/schema/job"
import { Effect } from "effect"
import type { BackgroundJob } from "./background-job"
import { toJobInfo } from "./job-info"

export type Lookup = {
  readonly get: (
    sessionID: string,
  ) => Effect.Effect<{ readonly parentID?: string } | undefined>
}

export type ListFilter = {
  readonly sessionID?: string
  readonly kind?: JobSchema.Kind
  readonly status?: JobSchema.Status
  readonly descendants?: boolean
}

/** Lists fork background jobs projected onto Job.Info, filtered by session, kind, status, and descendants. */
export const list = Effect.fn("Job.list")(function* (
  jobs: Pick<BackgroundJob.Interface, "list">,
  lookup: Lookup,
  filter: ListFilter = {},
) {
  const items = (yield* jobs.list()).flatMap((info) => {
    const projected = toJobInfo(info)
    if (!projected) return []
    if (filter.kind !== undefined && projected.kind !== filter.kind) return []
    if (filter.status !== undefined && projected.status !== filter.status) return []
    return [projected]
  })
  if (filter.sessionID === undefined) return items
  const sessionID = filter.sessionID
  if (!filter.descendants) return items.filter((item) => item.sessionID === sessionID)
  const parents = new Map<string, string | null>()
  return yield* Effect.filter(items, (item) => descends(lookup, parents, item.sessionID, sessionID))
})

export const cancel = Effect.fn("Job.cancel")(function* (
  jobs: Pick<BackgroundJob.Interface, "cancel">,
  id: string,
) {
  yield* jobs.cancel(id)
})

const descends = Effect.fnUntraced(function* (
  lookup: Lookup,
  parents: Map<string, string | null>,
  from: string,
  ancestor: string,
) {
  const seen = new Set<string>()
  let current: string | undefined = from
  while (current !== undefined && !seen.has(current)) {
    if (current === ancestor) return true
    seen.add(current)
    const cached = parents.get(current)
    if (cached !== undefined) {
      current = cached ?? undefined
      continue
    }
    const parentID = (yield* lookup.get(current))?.parentID
    parents.set(current, parentID ?? null)
    current = parentID
  }
  return false
})
