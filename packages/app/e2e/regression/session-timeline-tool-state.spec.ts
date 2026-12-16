import { expect, test } from "@playwright/test"
import {
  assistantMessage,
  partUpdated,
  setupTimeline,
  toolPart,
  userMessage,
} from "../performance/timeline-stability/fixture"

test("updates expanded web search links without resetting expansion", async ({ page }) => {
  const searchID = "prt_websearch_mutation"
  const input = { query: "timeline stability" }
  // The v2 projection addresses tool content by callID, so the seeded part and its updates share one.
  const search = (output: string) => ({
    ...toolPart(searchID, "websearch", "completed", input, { output }),
    callID: searchID,
  })
  const timeline = await setupTimeline(page, {
    separateTools: true,
    messages: [userMessage(), assistantMessage([search("https://example.com/one")])],
  })
  const wrapper = page.locator(`[data-timeline-part-id="${searchID}"]`)
  const trigger = wrapper.locator('[data-slot="collapsible-trigger"]')
  await trigger.click()
  await expect(trigger).toHaveAttribute("aria-expanded", "true")
  await timeline.send(partUpdated(search("https://example.com/one\nhttps://example.com/two")), 300)
  await expect(trigger).toHaveAttribute("aria-expanded", "true")
  await expect(wrapper.locator('a[href="https://example.com/two"]')).toBeVisible()
})

test("preserves an expanded tool error card across duplicate delivery", async ({ page }) => {
  const toolID = "prt_duplicate_error"
  const failed = {
    ...toolPart(toolID, "bash", "error", { command: "exit 1" }, { error: "Command failed visibly" }),
    callID: toolID,
  }
  const timeline = await setupTimeline(page, {
    separateTools: true,
    messages: [userMessage(), assistantMessage([failed])],
  })
  const wrapper = page.locator(`[data-timeline-part-id="${toolID}"]`)
  const trigger = wrapper.locator('[data-slot="collapsible-trigger"]')
  // Separate shell rows start expanded, so the card is already open before the duplicates arrive.
  await expect(trigger).toHaveAttribute("aria-expanded", "true")
  await timeline.send(partUpdated(failed), 150)
  await timeline.send(partUpdated(failed), 250)
  await expect(trigger).toHaveAttribute("aria-expanded", "true")
  await expect(wrapper).toContainText("Command failed visibly")
})

test("renders multiple question answers and preserves open state on answer updates", async ({ page }) => {
  const questionID = "prt_multi_question"
  const input = {
    questions: [
      { header: "First", question: "First choice?", options: [] },
      { header: "Second", question: "Second choice?", options: [], multiple: true },
    ],
  }
  const timeline = await setupTimeline(page, {
    separateTools: true,
    messages: [
      userMessage(),
      assistantMessage([
        {
          ...toolPart(questionID, "question", "completed", input, { metadata: { answers: [["A"], ["B", "C"]] } }),
          callID: questionID,
        },
      ]),
    ],
  })
  const wrapper = page.locator(`[data-timeline-part-id="${questionID}"]`)
  const trigger = wrapper.locator('[data-slot="collapsible-trigger"]')
  await expect(trigger).toHaveAttribute("aria-expanded", "true")
  await timeline.send(
    partUpdated({
      ...toolPart(questionID, "question", "completed", input, { metadata: { answers: [["Updated"], ["B", "C"]] } }),
      callID: questionID,
    }),
    300,
  )
  await expect(trigger).toHaveAttribute("aria-expanded", "true")
  await expect(wrapper).toContainText("Updated")
  await expect(wrapper).toContainText("B, C")
})
