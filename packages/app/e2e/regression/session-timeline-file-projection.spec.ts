import { expect, test } from "@playwright/test"
import { assistantMessage, setupTimeline, toolPart, userMessage } from "../performance/timeline-stability/fixture"

// File-mutating tools render through the shared `patch` renderer, which reads the persisted
// FileDiffInfo shape (`{ file, patch, additions, deletions, status }`) from tool metadata.
// A `write` is one added file; an `apply_patch` update carries before/after in its patch.
test("renders a created file card for a completed write", async ({ page }) => {
  const id = "prt_file_projection_write"
  await setupTimeline(page, {
    messages: [
      userMessage(),
      assistantMessage([
        toolPart(
          id,
          "write",
          "completed",
          { filePath: "src/write.ts", content: "export const written = true\n" },
          {
            metadata: {
              files: [
                {
                  file: "src/write.ts",
                  patch: "--- /dev/null\n+++ b/src/write.ts\n@@ -0,0 +1 @@\n+export const written = true\n",
                  additions: 1,
                  deletions: 0,
                  status: "added",
                },
              ],
            },
          },
        ),
      ]),
    ],
    settings: { editToolPartsExpanded: true },
  })

  const part = page.locator(`[data-timeline-part-id="${id}"]`)
  await expect(part.locator('[data-slot="apply-patch-filename"]')).toHaveText("write.ts")
  await expect(part).toContainText("Created")
  await expect(part.locator('[data-component="apply-patch-file-diff"]')).toBeVisible()
  await expect(part).toContainText("export const written = true")
  await part.locator('[data-slot="apply-patch-trigger-content"]').click()
  await expect(part.locator('[data-slot="accordion-trigger"]')).toHaveAttribute("aria-expanded", "false")
})

test("renders a completed single-file patch", async ({ page }) => {
  const id = "prt_file_projection_single_patch"
  await setupTimeline(page, {
    messages: [
      userMessage(),
      assistantMessage([
        toolPart(
          id,
          "apply_patch",
          "completed",
          { files: ["src/a.ts"] },
          {
            metadata: {
              files: [
                {
                  file: "src/a.ts",
                  patch:
                    "--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1 +1 @@\n-export const value = 1\n+export const value = 2\n",
                  additions: 1,
                  deletions: 1,
                  status: "modified",
                },
              ],
            },
          },
        ),
      ]),
    ],
    settings: { editToolPartsExpanded: true },
  })

  const part = page.locator(`[data-timeline-part-id="${id}"]`)
  await expect(part.locator('[data-slot="apply-patch-filename"]')).toHaveText("a.ts")
  await part.locator('[data-slot="apply-patch-trigger-content"]').click()
  await expect(part).toContainText("export const value = 2")
})
