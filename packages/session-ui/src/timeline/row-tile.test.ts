import { describe, expect, test } from "bun:test"
import { TimelineRow } from "./timeline-row"
import { rowTileSpec } from "./row-tile"

const ref = { messageID: "msg", partID: "part" }

describe("timeline row tiles", () => {
  test("maps rows and content to outline icons and status pips", () => {
    expect(rowTileSpec(new TimelineRow.TurnGap({ userMessageID: "u" }))).toBeUndefined()
    expect(rowTileSpec(new TimelineRow.UserMessage({ userMessageID: "u" }), { pending: true })).toEqual({
      icon: "prompt",
      state: "pending",
    })
    expect(rowTileSpec(new TimelineRow.CompactionQueued({ userMessageID: "u", inboxID: "i" }))).toEqual({
      icon: "archive",
      state: "pending",
    })
    expect(
      rowTileSpec(
        new TimelineRow.AssistantPart({ userMessageID: "u", group: { key: "k", type: "part", ref }, previousAssistantPart: false }),
        { content: { type: "tool", name: "edit", status: "running" } },
      ),
    ).toEqual({ icon: "edit", state: "running" })
    expect(
      rowTileSpec(
        new TimelineRow.AssistantPart({ userMessageID: "u", group: { key: "k", type: "part", ref }, previousAssistantPart: false }),
        { content: { type: "text" } },
      ),
    ).toEqual({ icon: "prompt" })
    expect(
      rowTileSpec(
        new TimelineRow.AssistantPart({
          userMessageID: "u",
          group: { key: "g", type: "file", refs: [ref] },
          previousAssistantPart: false,
        }),
      ),
    ).toEqual({ icon: "edit" })
  })
})
