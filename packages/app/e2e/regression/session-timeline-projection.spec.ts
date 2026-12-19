import { expect, test } from "@playwright/test"
import {
  assistantMessage,
  directory,
  sessionID,
  setupTimeline,
  status,
  toolPart,
  userMessage,
  userText,
} from "../performance/timeline-stability/fixture"

let rawSequence = 0

function v2Event(type: string, properties: Record<string, unknown>) {
  return { directory, payload: { id: `evt_timeline_projection_${++rawSequence}`, type, properties } }
}

test.describe("session timeline projection", () => {
  test("renders every admitted tool family and hides timeline-only exclusions", async ({ page }) => {
    const parts = [
      toolPart("prt_01_read", "read", "completed", { filePath: "src/a.ts" }),
      toolPart("prt_02_glob", "glob", "completed", { path: ".", pattern: "**/*.ts" }),
      toolPart("prt_03_grep", "grep", "completed", { path: ".", pattern: "value" }),
      toolPart("prt_04_list", "list", "completed", { path: "src" }),
      toolPart("prt_webfetch", "webfetch", "completed", { url: "https://example.com" }),
      toolPart(
        "prt_websearch",
        "websearch",
        "completed",
        { query: "timeline stability" },
        { output: "https://example.com/result" },
      ),
      toolPart("prt_task", "task", "completed", { description: "Inspect timeline", subagent_type: "explore" }),
      toolPart(
        "prt_bash",
        "bash",
        "completed",
        { command: "printf stable" },
        { output: "stable", title: "printf stable" },
      ),
      editPart("prt_edit"),
      toolPart("prt_write", "write", "completed", { filePath: "src/new.ts", content: "export const stable = true\n" }),
      patchPart("prt_patch"),
      toolPart("prt_todo", "todowrite", "completed", { todos: [{ content: "Hidden", status: "pending" }] }),
      toolPart(
        "prt_question",
        "question",
        "completed",
        { questions: [{ question: "Keep stable?", header: "Stability", options: [] }] },
        { metadata: { answers: [["Yes"]] } },
      ),
      toolPart("prt_skill", "skill", "completed", { name: "stability" }),
      toolPart("prt_custom", "custom_mcp_tool", "completed", { target: "timeline", count: 2 }),
    ]
    await setupTimeline(page, {
      messages: [userMessage(), assistantMessage(parts)],
      separateTools: true,
      viewport: { width: 1400, height: 2000 },
    })

    await expect(
      page.locator('[data-component="read-tool-group"][data-timeline-part-ids="prt_01_read"]'),
    ).toBeVisible()
    const fileGroup = page.locator('[data-component="tool-part-wrapper"][data-timeline-part-ids="prt_edit,prt_write"]')
    await expect(fileGroup).toBeVisible()
    await expect(fileGroup.locator('[data-slot="apply-patch-filename"]')).toContainText(["a.ts", "new.ts"])
    await expect(fileGroup).toContainText("Created")
    await expect(fileGroup).toContainText("export const stable = true")
    for (const id of [
      "prt_02_glob",
      "prt_03_grep",
      "prt_04_list",
      "prt_webfetch",
      "prt_websearch",
      "prt_task",
      "prt_bash",
      "prt_patch",
      "prt_question",
      "prt_skill",
      "prt_custom",
    ]) {
      await expect(page.locator(`[data-timeline-part-id="${id}"]`).first(), id).toBeVisible()
    }
    await expect(page.locator('[data-timeline-part-id="prt_todo"]')).toHaveCount(0)
  })

  test("projects gaps, dividers, assistant parts, and errors together", async ({ page }) => {
    const firstUser = userMessage(
      [
        userText("The user made the following comment regarding lines 4 through 8 of src/a.ts: Keep this stable", {
          id: "prt_comment",
          synthetic: true,
          metadata: {
            coderrupeeComment: {
              path: "src/a.ts",
              selection: { startLine: 4, startChar: 0, endLine: 8, endChar: 0 },
              comment: "Keep this stable",
            },
          },
        }),
        userText("Continue after the comment", { id: "prt_visible_user" }),
      ],
      { summary: { diffs: Array.from({ length: 11 }, (_, index) => summaryDiff(index)) } },
    )
    const aborted = assistantMessage([{ id: "prt_before_abort", type: "text", text: "Before interruption" }], {
      id: "msg_1001_assistant_aborted",
    })
    const failed = assistantMessage([{ id: "prt_after_abort", type: "text", text: "After interruption" }], {
      id: "msg_1002_assistant_failed",
      created: 1700000003000,
    })
    const nextUser = userMessage([userText("Second turn", { id: "prt_second_user" })], {
      id: "msg_2000_second_user",
      created: 1700000005000,
    })
    const nextAssistant = assistantMessage([{ id: "prt_second_text", type: "text", text: "Second response" }], {
      id: "msg_2001_second_assistant",
      parentID: "msg_2000_second_user",
      created: 1700000006000,
    })
    const timeline = await setupTimeline(page, { messages: [firstUser, aborted, failed, nextUser, nextAssistant] })
    await timeline.transport.send(
      v2Event("session.step.failed", {
        sessionID,
        assistantMessageID: "msg_1001_assistant_aborted",
        error: { type: "message.aborted", message: "Stopped" },
      }) as never,
    )
    await timeline.transport.send(
      v2Event("session.step.failed", {
        sessionID,
        assistantMessageID: "msg_1002_assistant_failed",
        error: {
          type: "provider_error",
          message: JSON.stringify({ error: { type: "provider_error", message: "Visible provider failure" } }),
        },
      }) as never,
    )
    await timeline.transport.send(
      v2Event("session.compaction.ended", { sessionID, reason: "auto", text: "" }) as never,
    )
    await timeline.send(status("idle"), 100)
    const scroller = page.locator(".scroll-view__viewport", { has: page.locator("[data-timeline-row]") })
    await scroller.evaluate((element) => (element.scrollTop = 0))

    await expect(page.locator('[data-timeline-row="TurnDivider"]')).toHaveCount(1)
    const compaction = page.locator('[data-component="session-compaction-message"] [data-slot="session-compaction-divider"]')
    await expect(compaction).toBeVisible()
    await expect(compaction).toHaveAttribute("data-state", "done")
    await expect(compaction).toHaveAttribute("aria-label", "Compacted")
    await expect(page.getByText("Visible provider failure")).toBeVisible()
    await scroller.evaluate((element) => (element.scrollTop = element.scrollHeight))
    await expect(page.locator('[data-timeline-row="TurnGap"]')).toBeVisible()
  })

  test("renders inline user comments without collapsing them", async ({ page }) => {
    const timeline = await setupTimeline(page, { messages: [userMessage(), assistantMessage()] })
    const comments = Array.from({ length: 6 }, (_, index) => ({
      type: "file",
      path: "src/a.ts",
      selection: { startLine: 4, startChar: 0, endLine: 8, endChar: 0 },
      comment: index === 0 ? "Keep this stable" : `Comment ${index + 1}`,
    }))
    await timeline.transport.send(
      v2Event("session.inbox.enqueued", {
        sessionID,
        inboxID: "msg_comment_overflow",
        item: {
          type: "user",
          delivery: "steer",
          payload: {
            text: "Continue after the comment",
            metadata: {
              displayText: "Continue after the comment",
              comments,
              attachments: [],
            },
          },
        },
      }) as never,
    )

    await expect(page.getByText("Continue after the comment", { exact: true })).toBeVisible()
    await expect(page.getByText("Keep this stable", { exact: true })).toBeVisible()
    const quotes = page.locator('[data-slot="user-message-quote-group"]')
    await expect(quotes).toHaveCount(6)
    await expect(quotes.locator('[data-slot="user-message-quote-reference-label"]')).toHaveText(
      Array.from({ length: 6 }, () => "a.ts:4-8"),
    )
    await expect(page.getByText("Comment 6", { exact: true })).toBeVisible()
    await expect(page.getByRole("button", { name: "Show more" })).toHaveCount(0)
  })

  test("renders interruption independently when the turn is not compacted", async ({ page }) => {
    const user = userMessage()
    const before = assistantMessage([{ id: "prt_before", type: "text", text: "Before" }], {
      id: "msg_1001_before",
    })
    const after = assistantMessage([{ id: "prt_after", type: "text", text: "After" }], {
      id: "msg_1002_after",
      created: 1700000003000,
    })
    const timeline = await setupTimeline(page, { messages: [user, before, after] })
    await timeline.transport.send(
      v2Event("session.step.failed", {
        sessionID,
        assistantMessageID: "msg_1001_before",
        error: { type: "message.aborted", message: "Stopped" },
      }) as never,
    )

    await expect(page.locator('[data-timeline-row="TurnDivider"]')).toContainText("Interrupted")
    const rows = await page
      .locator('[data-timeline-row="AssistantPart"], [data-timeline-row="TurnDivider"]')
      .evaluateAll((elements) => elements.map((element) => element.getAttribute("data-timeline-row")))
    expect(rows).toEqual(["AssistantPart", "TurnDivider", "AssistantPart"])
  })

  test("renders user image, file attachment, file reference, and agent reference", async ({ page }) => {
    const text = "Use @explore with @src/a.ts and inspect the attachments"
    const timeline = await setupTimeline(page, { messages: [userMessage(), assistantMessage()] })
    await timeline.transport.send(
      v2Event("session.inbox.enqueued", {
        sessionID,
        inboxID: "msg_rich_user",
        item: {
          type: "user",
          delivery: "steer",
          payload: {
            text,
            files: [
              {
                data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
                mime: "image/png",
                source: { type: "inline" },
                name: "pixel.png",
              },
              {
                data: "e30=",
                mime: "application/json",
                source: { type: "inline" },
                name: "tsconfig.json",
              },
              {
                data: "",
                mime: "text/plain",
                source: { type: "inline" },
                name: "a.ts",
                mention: { start: 18, end: 27, text: "@src/a.ts" },
              },
            ],
            agents: [{ name: "explore", mention: { start: 4, end: 12, text: "@explore" } }],
          },
        },
      }) as never,
    )

    await expect(page.getByAltText("pixel.png")).toBeVisible()
    await expect(page.getByText("tsconfig.json")).toBeVisible()
    await expect(page.getByText("@src/a.ts", { exact: true })).toBeVisible()
    await expect(page.getByText("@explore", { exact: true })).toBeVisible()
  })
})

function editPart(id: string) {
  return toolPart(
    id,
    "edit",
    "completed",
    { path: "src/a.ts" },
    {
      metadata: {
        files: [
          {
            file: "src/a.ts",
            patch: "--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1 +1 @@\n-export const value = 1\n+export const value = 2\n",
            additions: 1,
            deletions: 1,
            status: "modified",
          },
        ],
      },
    },
  )
}

function patchPart(id: string) {
  return toolPart(
    id,
    "apply_patch",
    "completed",
    { files: ["src/a.ts", "src/b.ts"] },
    {
      metadata: {
        files: [
          patchFile("src/a.ts", "update"),
          patchFile("src/b.ts", "add"),
          patchFile("src/old.ts", "delete"),
          { ...patchFile("src/moved.ts", "move"), move: "src/new-place.ts" },
        ],
      },
    },
  )
}

function patchFile(filePath: string, type: "add" | "update" | "delete" | "move") {
  const patch =
    type === "add"
      ? `--- /dev/null\n+++ b/${filePath}\n@@ -0,0 +1 @@\n+export const after = true\n`
      : type === "delete"
        ? `--- a/${filePath}\n+++ /dev/null\n@@ -1 +0,0 @@\n-export const before = true\n`
        : `--- a/${filePath}\n+++ b/${filePath}\n@@ -1 +1 @@\n-export const before = true\n+export const after = true\n`
  return {
    file: filePath,
    patch,
    additions: type === "delete" ? 0 : 1,
    deletions: type === "add" ? 0 : 1,
    status: type === "add" ? ("added" as const) : type === "delete" ? ("deleted" as const) : ("modified" as const),
  }
}

function summaryDiff(index: number) {
  return {
    file: `src/diff-${index}.ts`,
    additions: 1,
    deletions: 1,
    patch: `@@ -1 +1 @@\n-export const value = ${index}\n+export const value = ${index + 1}`,
  }
}

