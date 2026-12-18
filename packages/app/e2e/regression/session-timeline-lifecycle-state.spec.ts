import { timelinePresets } from "@coderrupee/session-ui/timeline/detail"
import { expect, test } from "@playwright/test"
import {
  assistantMessage,
  completedAssistantInfo,
  directory,
  messageUpdated,
  partUpdated,
  reasoningPart,
  sessionID,
  setupTimeline,
  shell,
  status,
  textPart,
  userMessage,
} from "../performance/timeline-stability/fixture"

for (const expanded of [false, true]) {
  test(`preserves shell user intent from a ${expanded ? "expanded" : "collapsed"} default`, async ({ page }) => {
    const id = `prt_shell_default_${expanded}`
    const timeline = await setupTimeline(page, {
      messages: [userMessage(), assistantMessage([shell(id, "completed", lines(3))])],
      // Keep the shell its own row so its own disclosure carries the user intent.
      settings: {
        timelineDetail: {
          ...timelinePresets[2].value,
          shell: { placement: "separate", details: expanded ? "expanded" : "collapsed" },
        },
      },
    })
    const trigger = page.locator(
      `[data-component="tool-part-wrapper"][data-timeline-part-id="${id}"] [data-slot="collapsible-trigger"]`,
    )
    await expect(trigger).toHaveAttribute("aria-expanded", String(expanded))
    await trigger.click()
    await expect(trigger).toHaveAttribute("aria-expanded", String(!expanded))

    await timeline.send(partUpdated(shell(id, "completed", lines(6))), 180)
    await timeline.send(partUpdated(textPart(`prt_sibling_${expanded}`, "Sibling content")), 180)
    await timeline.send(status("busy"), 100)
    await timeline.send(status("idle"), 250)
    await expect(trigger).toHaveAttribute("aria-expanded", String(!expanded))
  })
}

test("shows and expands a running shell command without shimmering it", async ({ page }) => {
  const id = "prt_shell_running_command"
  const command = "sleep 10 && echo done"
  await setupTimeline(page, {
    messages: [userMessage(), assistantMessage([shell(id, "running", "still running", command)], { completed: false })],
    settings: {
      timelineDetail: {
        ...timelinePresets[2].value,
        shell: { placement: "separate", details: "collapsed" },
      },
    },
  })

  const tool = page.locator(`[data-timeline-part-id="${id}"]`)
  await expect(tool.locator('[data-component="text-shimmer"]')).toHaveAttribute("data-active", "true")
  await expect(tool.locator('[data-component="shell-submessage"]')).toHaveText(command)
  await expect(tool.locator('[data-component="shell-submessage"] [data-component="text-shimmer"]')).toHaveCount(0)
  await tool.locator('[data-slot="collapsible-trigger"]').click()
  await expect(tool.locator('[data-slot="collapsible-trigger"]')).toHaveAttribute("aria-expanded", "true")
  await expect(tool.locator('[data-slot="bash-result"] [data-slot="bash-pre"]')).toContainText("still running")
})

test("shows live thinking while busy and keeps reasoning collapsed through idle", async ({ page }) => {
  const reasoningID = "prt_reasoning_hidden"
  const assistant = assistantMessage([reasoningPart(reasoningID, "## Inspecting stability")], { completed: false })
  const timeline = await setupTimeline(page, {
    messages: [userMessage(), assistant],
    settings: { showReasoningSummaries: false },
    cpuRate: 4,
  })
  await timeline.send(status("busy"), 150)

  const thinking = page.locator('[data-component="context-tool-group-trigger"][aria-label="Thinking"]')
  await expect(thinking).toBeVisible()
  await expect(thinking.locator('[data-component="text-shimmer"]')).toHaveAttribute("data-active", "true")
  await expect(page.getByText("Inspecting stability", { exact: true })).toHaveCount(0)
  await expect(page.locator('[data-component="reasoning-part"]')).toHaveCount(0)
  await timeline.send(partUpdated(shell("prt_reasoning_shell", "running")), 160)
  await expect(thinking).toHaveCount(0)
  await expect(page.locator('[data-component="session-working"]')).toBeVisible()
  await timeline.send(partUpdated(shell("prt_reasoning_shell", "completed", "done")), 180)
  await timeline.send(messageUpdated(completedAssistantInfo(assistant.info)), 100)
  await timeline.send(status("idle"), 300)
  await expect(thinking).toHaveCount(0)
  await expect(page.locator('[data-component="session-working"]')).toHaveCount(0)
  await expect(page.locator('[data-component="reasoning-part"]')).toHaveCount(0)
})

test("moves busy through retry and recovery to final idle content", async ({ page }) => {
  const assistant = assistantMessage([], { completed: false })
  const timeline = await setupTimeline(page, {
    messages: [
      userMessage(undefined, {
        summary: {
          diffs: [
            {
              file: "src/retry.ts",
              additions: 1,
              deletions: 1,
              patch: "@@ -1 +1 @@\n-export const retry = false\n+export const retry = true",
            },
          ],
        },
      }),
      assistant,
    ],
  })
  const raw = (type: string, properties: Record<string, unknown>) =>
    timeline.transport.send({ directory, payload: { id: `evt_${type}`, type, properties } } as never)
  const working = page.locator('[data-component="session-working"]')
  await timeline.send(status("busy"), 140)
  await expect(working).toBeVisible()
  await timeline.send(status("retry"), 180)
  await raw("session.retry.scheduled", {
    sessionID,
    assistantMessageID: assistant.info.id,
    attempt: 1,
    at: 1700000010000,
    error: { message: "Rate limited" },
  })
  const retry = page.locator('[data-timeline-row="Retry"]')
  await expect(retry).toBeVisible()
  await expect(retry).toContainText("Rate limited")
  await expect(working).toHaveCount(0)
  await timeline.send(status("busy", 2), 180)
  await raw("session.step.started", {
    sessionID,
    assistantMessageID: assistant.info.id,
    agent: "build",
    model: { id: "claude-opus-4-6", providerID: "coderrupee" },
    started: 1700000001000,
  })
  await expect(retry).toHaveCount(0)
  await expect(working).toBeVisible()
  await timeline.send(partUpdated(textPart("prt_recovered", "Recovered response")), 140)
  await timeline.send(messageUpdated(completedAssistantInfo(assistant.info)), 100)
  await timeline.send(status("idle"), 350)
  await expect(retry).toHaveCount(0)
  await expect(working).toHaveCount(0)
  await expect(page.getByText("Recovered response", { exact: true })).toBeVisible()
})

function lines(count: number) {
  return Array.from({ length: count }, (_, index) => `line ${index + 1}`).join("\n")
}

