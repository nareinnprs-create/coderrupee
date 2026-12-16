
import { base64Encode } from "@coderrupee/core/util/encode"
import { expect, test, type Page } from "@playwright/test"
import { liveEventStream } from "../utils/event-stream"
import { mockCoderRupeeServer } from "../utils/mock-server"
import { expectAppVisible, expectSessionTitle } from "../utils/waits"

const directory = "C:/CoderRupee/ReviewTerminalStacked"
const projectID = "proj_review_terminal_stacked"
const sessionID = "ses_review_terminal_stacked"
const title = "Review terminal stacked"
const ptyID = "pty_review_terminal"
const server = `http://${process.env.PLAYWRIGHT_SERVER_HOST ?? "127.0.0.1"}:${process.env.PLAYWRIGHT_SERVER_PORT ?? "4096"}`

const diffs = Array.from({ length: 2_740 }, (_, index) =>
  fileDiff(`src/generated-${String(index).padStart(4, "0")}.ts`),
)

test.use({ viewport: { width: 1400, height: 900 } })

// With a large virtualized review tree open, opening the terminal keeps both panes sized to their
// parents and leaves the tree's virtualization intact across terminal toggles and viewport resizes.
test("keeps the review tree and terminal sized when both panels are open", async ({ page }) => {
  test.setTimeout(120_000)
  await setup(page)

  await page.goto(sessionHref(sessionID))
  await expectSessionTitle(page, title)

  await page.keyboard.press("Control+Alt+r")
  const review = page.locator('#review-panel [data-component="session-review-v2"]')
  await expectAppVisible(review)
  await expectAppVisible(page.getByRole("treeitem", { name: "generated-0000.ts" }))

  await page.keyboard.press("Control+Backquote")
  await expectAppVisible(page.locator("#terminal-panel"))
  await expectAppVisible(page.locator('[data-component="terminal"]'))
  // The terminal starts in the side pane; move its tab to the bottom pane so both panes stay open.
  await dragTerminalToBottomPane(page)
  await expectAppVisible(page.locator("#bottom-panel"))
  await expectStackGeometry(page)

  // The tree still virtualizes after the terminal takes the lower half.
  const viewport = page.locator('#review-panel [data-slot="session-review-v2-sidebar-viewport"]')
  await viewport.hover()
  await page.mouse.wheel(0, 100_000)
  await expect
    .poll(() => viewport.evaluate((element) => element.scrollHeight - element.clientHeight - element.scrollTop))
    .toBeLessThanOrEqual(1)
  await expect(page.getByRole("treeitem", { name: "generated-2739.ts" })).toBeVisible()

  // Toggling the terminal closed and back keeps the review tree intact.
  await page.keyboard.press("Control+Backquote")
  await expect(page.getByRole("treeitem", { name: "generated-2739.ts" })).toBeVisible()
  await page.keyboard.press("Control+Backquote")
  await expectAppVisible(page.locator('[data-component="terminal"]'))
  await expect(page.getByRole("treeitem", { name: "generated-2739.ts" })).toBeVisible()

  await page.setViewportSize({ width: 1_000, height: 700 })
  await viewport.hover()
  await page.mouse.wheel(0, 100_000)
  await expect
    .poll(() => viewport.evaluate((element) => element.scrollHeight - element.clientHeight - element.scrollTop))
    .toBeLessThanOrEqual(1)
  await expectAppVisible(page.getByRole("treeitem", { name: "generated-2739.ts" }))
  await expectStackGeometry(page)
})

function sessionHref(sessionID: string) {
  return `/server/${base64Encode(server)}/session/${sessionID}`
}

/** Drags the terminal's tab into the chat's bottom quarter, which opens the bottom pane with it. */
async function dragTerminalToBottomPane(page: Page) {
  const tab = await page.getByRole("tab", { name: "Terminal 1" }).boundingBox()
  const chat = await page.locator('[data-slot="session-chat-panel"]').boundingBox()
  if (!tab || !chat) throw new Error("terminal tab or chat panel missing")

  const from = { x: tab.x + tab.width / 2, y: tab.y + tab.height / 2 }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 8, from.y + 8)
  await page.mouse.move(chat.x + chat.width / 2, chat.y + chat.height - 20, { steps: 5 })
  await page.mouse.up()
}

function ptyLocation() {
  return { directory, project: { id: projectID, directory } }
}

function ptyInfo() {
  return {
    id: ptyID,
    title: "Terminal 1",
    command: "cmd.exe",
    args: [],
    cwd: directory,
    status: "running" as const,
    pid: 1,
    sessionID,
    userTitle: null,
    foregroundProcess: null,
    size: { cols: 80, rows: 24 },
    output: { head: 0, tail: 0 },
  }
}

async function expectStackGeometry(page: Page) {
  const geometry = await page.evaluate(() => {
    const review = document.querySelector<HTMLElement>("#review-panel")!
    const terminal = document.querySelector<HTMLElement>("#terminal-panel")!
    const reviewParent = review.parentElement!.getBoundingClientRect()
    const terminalParent = terminal.parentElement!.getBoundingClientRect()
    return {
      review: review.getBoundingClientRect().height,
      reviewParent: reviewParent.height,
      terminal: terminal.getBoundingClientRect().height,
      terminalParent: terminalParent.height,
    }
  })
  expect(Math.abs(geometry.review - geometry.reviewParent)).toBeLessThanOrEqual(1)
  expect(Math.abs(geometry.terminal - geometry.terminalParent)).toBeLessThanOrEqual(1)
}

async function setup(page: Page) {
  await liveEventStream().ready
  await mockCoderRupeeServer(page, {
    liveEvents: true,
    protocol: "v2",
    directory,
    project: {
      id: projectID,
      worktree: directory,
      vcs: "git",
      name: "review-terminal-stacked",
      time: { created: 1700000000000, updated: 1700000000000 },
      sandboxes: [],
    },
    provider: {
      all: [
        {
          id: "coderrupee",
          name: "CoderRupee",
          models: { test: { id: "test", name: "Test", limit: { context: 200_000 } } },
        },
      ],
      connected: ["coderrupee"],
      default: { providerID: "coderrupee", modelID: "test" },
    },
    sessions: [
      {
        id: sessionID,
        slug: "review-terminal-stacked",
        projectID,
        directory,
        title,
        version: "dev",
        time: { created: 1700000000000, updated: 1700000000000 },
      },
    ],
    pageMessages: () => ({ items: [] }),
    vcsDiff: diffs,
  })

  await page.route("**/api/experimental/session/*/terminal", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({
        location: ptyLocation(),
        data: route.request().method() === "POST" ? ptyInfo() : [ptyInfo()],
      }),
    }),
  )
  await page.route("**/api/experimental/persistent-pty/*/connect-token", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({ location: ptyLocation(), data: { ticket: "e2e-ticket", expires_in: 60 } }),
    }),
  )
  await page.route("**/api/experimental/persistent-pty/*/snapshot", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({
        location: ptyLocation(),
        data: { info: ptyInfo(), text: "", checkpoint: "", cursor: { x: 0, y: 0 } },
      }),
    }),
  )
  await page.routeWebSocket(new RegExp(`/api/experimental/persistent-pty/${ptyID}/connect`), () => undefined)

  await page.addInitScript(
    ({ directory, server, sessionId }) => {
      localStorage.setItem("settings.v3", JSON.stringify({ general: { newLayoutDesigns: true } }))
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
}

function fileDiff(file: string) {
  return {
    file,
    additions: 100,
    deletions: 0,
    status: "modified",
    patch: `diff --git a/${file} b/${file}\n--- a/${file}\n+++ b/${file}\n@@ -1 +1 @@\n-export const value = 'before'\n+export const value = 'after'\n`,
  }
}
