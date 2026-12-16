import { timelinePresets } from "@coderrupee/session-ui/timeline/detail"
import { expect, test } from "@playwright/test"
import {
  assistantMessage,
  reasoningPart,
  setupTimeline,
  status,
  textPart,
  toolPart,
  userMessage,
} from "../performance/timeline-stability/fixture"

const profiles = [
  { name: "summaries off no reasoning", summaries: false, reasoning: "", other: false },
  {
    name: "summaries off reasoning heading",
    summaries: false,
    reasoning: "## Inspecting stability",
    other: false,
  },
  {
    name: "summaries off with visible tool",
    summaries: false,
    reasoning: "## Inspecting stability",
    other: true,
  },
  { name: "summaries on no content", summaries: true, reasoning: "", other: false },
  {
    name: "summaries on blank reasoning",
    summaries: true,
    reasoning: "   ",
    other: false,
  },
  {
    name: "summaries on visible reasoning",
    summaries: true,
    reasoning: "## Inspecting stability",
    other: false,
  },
  {
    name: "summaries on visible tool no reasoning",
    summaries: true,
    reasoning: "",
    other: true,
  },
] as const

for (const profile of profiles) {
  test(`projects busy reasoning profile ${profile.name}`, async ({ page }) => {
    const index = profiles.indexOf(profile)
    const reasoningID = `prt_reasoning_matrix_${index}`
    const parts = [
      ...(profile.reasoning ? [reasoningPart(reasoningID, profile.reasoning)] : []),
      ...(profile.other ? [toolPart(`prt_reasoning_tool_${index}`, "skill", "running", { name: "inspect" })] : []),
    ]
    const timeline = await setupTimeline(page, {
      messages: [userMessage(), assistantMessage(parts, { completed: false })],
      settings: {
        timelineDetail: {
          ...timelinePresets[0].value,
          thinking: { placement: "separate", details: profile.summaries ? "expanded" : "collapsed" },
        },
      },
    })
    await timeline.send(status("busy"), 150)

    const present = profile.reasoning.length > 0
    // Only the live trailing reasoning renders as the streaming Thinking row; reasoning followed by
    // a tool stays part of the assistant content.
    const live = present && !profile.other
    await expect(page.locator('[data-timeline-row="Thinking"]')).toHaveCount(live ? 1 : 0)
    await expect(page.locator('[data-component="reasoning-part"]')).toHaveCount(present ? 1 : 0)
    // A grouped, collapsed reasoning row shows neither its heading nor its body.
    if (!live || !profile.reasoning.trim()) return

    // Collapsed shows the heading subtitle; expanded shows the reasoning body.
    await expect(page.locator('[data-component="reasoning-part"]')).toContainText("Inspecting stability")
  })
}

test("does not infer reasoning visibility from provider identity", async ({ page }) => {
  const timeline = await setupTimeline(page, {
    messages: [
      userMessage(),
      assistantMessage([textPart("prt_provider_text", "No reasoning payload")], { completed: false }),
    ],
    settings: { showReasoningSummaries: true },
  })
  await timeline.send(status("busy"), 150)

  await expect(page.locator('[data-timeline-row="Thinking"]')).toHaveCount(0)
  await expect(page.locator('[data-timeline-part-id*="reasoning"]')).toHaveCount(0)
  await expect(timeline.part("prt_provider_text")).toBeVisible()
})
