import { describe, expect, test } from "bun:test"
import { timelinePresets } from "../timeline/detail"
import { projectionRuns } from "../timeline/placement-reactivity"
import { createNextTimelineProjection } from "./projection"

const detail = timelinePresets.find((item) => item.id === "detailed")!.value

// Solid's server build does not track, so this runs with `bun test --conditions=browser`.
describe("New timeline placement reactivity", () => {
  test("does not rebuild its rows while calls stream or report progress", () => {
    const runs = projectionRuns(
      (messages, status) =>
        createNextTimelineProjection({ sessionMessages: messages, status, timelineDetail: () => detail }).rows,
    )

    expect(runs).toEqual({ streamed: 0, moved: 1, changed: [1, 1], scripted: 1 })
  })
})
