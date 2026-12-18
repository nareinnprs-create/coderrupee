import { timelinePresets } from "@coderrupee/session-ui/timeline/detail"
import { expect, test } from "@playwright/test"
import {
  assistantMessage,
  partUpdated,
  setupTimeline,
  toolPart,
  userMessage,
} from "../performance/timeline-stability/fixture"

test("updates edit diagnostics without resetting manual collapse state", async ({ page }) => {
  const editID = "prt_diagnostics_edit"
  const base = editPart(editID, [])
  const timeline = await setupTimeline(page, {
    messages: [userMessage(), assistantMessage([base])],
    settings: { editToolPartsExpanded: true },
  })
  const trigger = page.locator(`[data-timeline-part-id="${editID}"] [data-slot="accordion-trigger"]`).first()
  await trigger.click()
  await expect(trigger).toHaveAttribute("aria-expanded", "false")
  await timeline.send(
    partUpdated(editPart(editID, [diagnostic("First failure", 2), diagnostic("Second failure", 4)])),
    300,
  )
  await expect(trigger).toHaveAttribute("aria-expanded", "false")
  await expect(page.getByText("First failure", { exact: true })).toBeVisible()
  await expect(page.getByText("Second failure", { exact: true })).toBeVisible()
  await timeline.send(partUpdated(editPart(editID, [])), 300)
  await expect(trigger).toHaveAttribute("aria-expanded", "false")
  await expect(page.getByText("First failure", { exact: true })).toHaveCount(0)
  await expect(page.getByText("Second failure", { exact: true })).toHaveCount(0)
})

test("preserves nested patch file state through outer collapse and reopen", async ({ page }) => {
  const patchID = "prt_nested_patch"
  const files = [patchFile("src/a.ts", "update"), patchFile("src/b.ts", "add"), patchFile("src/old.ts", "delete")]
  await setupTimeline(page, {
    messages: [
      userMessage(),
      assistantMessage([
        toolPart(
          patchID,
          "patch",
          "completed",
          { files: files.map((file) => file.filePath) },
          { metadata: { files } },
        ),
      ]),
    ],
    settings: { timelineDetail: { ...timelinePresets[2].value } },
  })
  const group = page.locator(`[data-component="collapsed-tool-group"][data-timeline-part-ids="${patchID}"]`)
  const outer = group.locator('[data-slot="collapsible-trigger"]').first()
  await expect(outer).toHaveAttribute("aria-expanded", "false")
  await outer.click()
  await expect(outer).toHaveAttribute("aria-expanded", "true")
  const wrapper = group.locator(`[data-component="tool-part-wrapper"][data-timeline-part-id="${patchID}"]`)
  const deleted = wrapper.locator('[data-scope="apply-patch"] [data-type="delete"]')
  await deleted.getByRole("button").click()
  await expect(deleted.getByRole("button")).toHaveAttribute("aria-expanded", "true")
  await outer.click()
  await expect(outer).toHaveAttribute("aria-expanded", "false")
  await outer.click()
  await expect(outer).toHaveAttribute("aria-expanded", "true")
  await expect(deleted.getByRole("button")).toHaveAttribute("aria-expanded", "true")
})

function patchFile(filePath: string, type: "add" | "update" | "delete") {
  const before = type === "add" ? "" : source(false)
  const after = type === "delete" ? "" : source(true)
  const patch =
    type === "add"
      ? `--- /dev/null\n+++ b/${filePath}\n@@ -0,0 +1,12 @@\n${after
          .split("\n")
          .slice(0, -1)
          .map((line) => `+${line}`)
          .join("\n")}\n`
      : type === "delete"
        ? `--- a/${filePath}\n+++ /dev/null\n@@ -1,12 +0,0 @@\n${before
            .split("\n")
            .slice(0, -1)
            .map((line) => `-${line}`)
            .join("\n")}\n`
        : `--- a/${filePath}\n+++ b/${filePath}\n@@ -1,12 +1,12 @@\n${before
            .split("\n")
            .slice(0, -1)
            .map((line, index) => `-${line}\n+${after.split("\n")[index]}`)
            .join("\n")}\n`
  return {
    file: filePath,
    patch,
    additions: type === "delete" ? 0 : 4,
    deletions: type === "add" ? 0 : 3,
    status: type === "add" ? ("added" as const) : type === "delete" ? ("deleted" as const) : ("modified" as const),
  }
}

function editPart(id: string, diagnostics: Record<string, unknown>[]) {
  const before = source(false)
  const after = source(true)
  const patch = `--- a/src/edit.ts\n+++ b/src/edit.ts\n@@ -1,12 +1,12 @@\n${before
    .split("\n")
    .slice(0, -1)
    .map((line, index) => `-${line}\n+${after.split("\n")[index]}`)
    .join("\n")}\n`
  return toolPart(
    id,
    "edit",
    "completed",
    { path: "src/edit.ts" },
    {
      metadata: {
        files: [{ file: "src/edit.ts", patch, additions: 1, deletions: 1, status: "modified" }],
        diagnostics: { "src/edit.ts": diagnostics },
      },
    },
  )
}

function diagnostic(message: string, line: number) {
  return { message, severity: 1, range: { start: { line, character: 0 }, end: { line, character: 2 } } }
}

function source(changed: boolean) {
  return Array.from({ length: 12 }, (_, index) => `export const value${index} = ${changed ? index + 1 : index}\n`).join(
    "",
  )
}

