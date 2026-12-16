
import { expect, test, type Page } from "@playwright/test"
import { base64Encode } from "@coderrupee/core/util/encode"
import { liveEventStream } from "../utils/event-stream"
import { mockCoderRupeeServer } from "../utils/mock-server"
import { expectAppVisible, expectSessionTitle } from "../utils/waits"

test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    ({ directory, server, sessionId }) => {
      localStorage.setItem(
        "coderrupee.global.dat:server",
        JSON.stringify({
          projects: { local: [{ worktree: directory, expanded: true }] },
          lastProject: { local: directory },
        }),
      )
      localStorage.setItem(
        "coderrupee.window.browser.dat:tabs",
        JSON.stringify([{ type: "session", server, sessionId }]),
      )
    },
    { directory, server, sessionId: sessionID },
  )
})


test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("settings.v3", JSON.stringify({ general: { newLayoutDesigns: true } }))
  })
})


test.use({ viewport: { width: 1440, height: 900 } })

const server = `http://${process.env.PLAYWRIGHT_SERVER_HOST ?? "127.0.0.1"}:${process.env.PLAYWRIGHT_SERVER_PORT ?? "4096"}`

const directory = "C:/CoderRupee/ReviewLineCommentRegression"
const sessionID = "ses_review_line_comment_regression"
const title = "Review line comment regression"

test.beforeEach(async ({ page }) => {
  await openReview(page)
})

test("opens the comment editor when code is clicked", async ({ page }) => {
  const review = await openReview(page)
  const line = review.getByText("export const value = 'after'", { exact: true })
  await expectAppVisible(line)
  console.log(
    "DOM>>>",
    JSON.stringify(
      await review.evaluate((element) => ({
        numbers: Array.from(element.querySelectorAll("[data-column-number]"))
          .slice(0, 8)
          .map((node) => node.outerHTML.slice(0, 300)),
        buttons: Array.from(element.querySelectorAll("button")).map((node) => node.getAttribute("aria-label")),
        diff: element.querySelector('[data-slot="session-review-v2-diff-scroll"]')?.innerHTML.slice(0, 1200),
      })),
    ),
  )
  await line.click()

  await expect(review.getByRole("textbox")).toBeVisible()
  await expect(review.locator('[data-slot="line-comment-editor-label"]')).toHaveText("Commenting on line 2")
})

test("opens the comment editor when a line number is clicked", async ({ page }) => {
  const review = page.locator('[data-component="session-review"]')
  const lineNumber = review.locator('[data-column-number="1"]').last()
  await expectAppVisible(lineNumber)
  await lineNumber.click()

  await expect(review.getByRole("textbox")).toBeVisible()
  await expect(review.locator('[data-slot="line-comment-editor-label"]')).toHaveText("Commenting on line 1")
})

test("opens the comment editor for a line number range", async ({ page }) => {
  const review = page.locator('[data-component="session-review"]')
  const start = review.locator('[data-column-number="1"]').last()
  const end = review.locator('[data-column-number="3"]').last()
  await expectAppVisible(start)
  await expectAppVisible(end)

  await start.dragTo(end)

  await expect(review.getByRole("textbox")).toBeVisible()
  await expect(review.locator('[data-slot="line-comment-editor-label"]')).toHaveText("Commenting on lines 1-3")
})

test("shows a comment button when a line number is hovered", async ({ page }) => {
  const review = page.locator('[data-component="session-review"]')
  const lineNumber = review.locator('[data-column-number="1"]').last()
  await expectAppVisible(lineNumber)

  const comment = review.getByRole("button", { name: "Comment", exact: true })
  await expect(async () => {
    await lineNumber.hover()
    await expect(lineNumber).toHaveAttribute("data-hovered", "")
    await expect(comment).toHaveCount(1)
    await expect(comment).toHaveCSS("pointer-events", "auto")
    await comment.focus()
    await expect(comment).toBeFocused()
  }).toPass({ timeout: 10_000 })
  await comment.press("Enter")
  await expect(review.getByRole("textbox")).toBeVisible()
  await expect(review.locator('[data-slot="line-comment-editor-label"]')).toHaveText("Commenting on line 1")
})

test("stages a submitted line comment in the prompt context", async ({ page }) => {
  page.on("request", (request) => {
    expect.soft(request.method(), `unexpected ${request.method()} ${new URL(request.url()).pathname}`).toBe("GET")
  })

  const review = page.locator('[data-component="session-review"]')
  await review.getByText("export const value = 'after'", { exact: true }).click()
  const textbox = review.getByRole("textbox")
  await expect(textbox).toBeVisible()
  await expect(review.locator('[data-slot="line-comment-editor-label"]')).toHaveText("Commenting on line 2")
  await textbox.fill("Use the existing value instead")
  const submit = review.locator('[data-slot="line-comment-action"][data-variant="primary"]')
  await expect(submit).toBeEnabled()
  await submit.click()

  await expect(review.getByText("Use the existing value instead", { exact: true })).toBeVisible()
  await page.getByRole("tab", { name: "Session" }).click()
  const context = page.getByText("Use the existing value instead", { exact: true }).last()
  await expect(context).toBeVisible()
  await expect(context.locator("..")).toContainText("review.ts:2")
})

async function openReview(page: Page) {
  await liveEventStream().ready
  await mockCoderRupeeServer(page, {
    liveEvents: true,
    protocol: "v2",
    directory,
    project: {
      id: "proj_review_line_comment_regression",
      worktree: directory,
      vcs: "git",
      name: "review-line-comment-regression",
      time: { created: 1700000000000, updated: 1700000000000 },
      sandboxes: [],
    },
    provider: { all: [], connected: [], default: {} },
    sessions: [
      {
        id: sessionID,
        slug: "review-line-comment-regression",
        projectID: "proj_review_line_comment_regression",
        directory,
        title,
        version: "dev",
        time: { created: 1700000000000, updated: 1700000000000 },
      },
    ],
    vcsDiff: [
      {
        file: "src/review.ts",
        additions: 1,
        deletions: 1,
        status: "modified",
        patch:
          "diff --git a/src/review.ts b/src/review.ts\n--- a/src/review.ts\n+++ b/src/review.ts\n@@ -1,3 +1,3 @@\n export const first = 1\n-export const value = 'before'\n+export const value = 'after'\n export const last = 3\n",
      },
    ],
    pageMessages: () => ({
      items: [
        {
          info: {
            id: "msg_review_line_comment_regression",
            sessionID,
            role: "user",
            time: { created: 1700000000000 },
            summary: { diffs: [] },
            agent: "build",
            model: { providerID: "coderrupee", modelID: "test" },
          },
          parts: [
            {
              id: "prt_review_line_comment_regression",
              sessionID,
              messageID: "msg_review_line_comment_regression",
              type: "text",
              text: "Review this change.",
            },
          ],
        },
      ],
    }),
  })

  await page.goto(`/server/${base64Encode(server)}/session/${sessionID}`)
  page.on("request", (request) => {
    if (/vcs|diff/.test(request.url())) console.log("REQ>>>", request.url())
  })
  page.on("response", (response) => {
    if (response.url().includes("vcs/diff"))
      console.log("RES>>>", response.status(), response.request().method(), new URL(response.url()).pathname, response.ok())
  })
  await expectSessionTitle(page, title)
  await expectAppVisible(page.getByRole("textbox", { name: "Prompt" }))
  const diffResponse = page.waitForResponse(
    (response) =>
      response.request().method() === "GET" && response.ok() && new URL(response.url()).pathname === "/api/vcs/diff",
  )
  await page.keyboard.press("Control+Alt+r")
  await expect(page.locator("#review-panel [role=tab]").first()).toBeVisible({ timeout: 5000 })
  console.log(
    "REQS>>>",
    JSON.stringify(await page.evaluate(() => performance.getEntriesByType("resource").map((entry) => entry.name).filter((name) => name.includes("diff")))),
  )
  console.log(
    "AFTER>>>",
    JSON.stringify({
      tabs: await page.locator("#review-panel [role=tab]").allTextContents(),
      panel: await page.locator("#review-panel").count(),
      narrow: await page.evaluate(() => window.innerWidth),
    }),
  )
  expect((await (await diffResponse).json()).data).toHaveLength(1)
  await expect(page.getByRole("tab", { selected: true })).toHaveAccessibleName(/Files Changed/)

  const review = page.locator('#review-panel [data-component="session-review-v2"]')
  await expectAppVisible(review)
  await expectAppVisible(review.getByText("export const value = 'after'", { exact: true }))
  return review
}
