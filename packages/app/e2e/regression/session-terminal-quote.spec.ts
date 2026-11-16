import { base64Encode } from "@coderrupee/core/util/encode"
import { expect, test } from "@playwright/test"
import { mockCoderRupeeServer } from "../utils/mock-server"
import { expectSessionTitle } from "../utils/waits"

const directory = "C:/CoderRupee/TerminalQuote"
const projectID = "proj_terminal_quote"
const sessionID = "ses_terminal_quote"
const ptyID = "pty_terminal_quote"

test.use({ viewport: { width: 1440, height: 900 } })

test.beforeEach(async ({ page }) => {
  await mockCoderRupeeServer(page, {
    protocol: "v2",
    directory,
    project: {
      id: projectID,
      worktree: directory,
      vcs: "git",
      name: "terminal-quote",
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
        slug: "terminal-quote",
        projectID,
        directory,
        title: "Terminal quote",
        version: "dev",
        time: { created: 1700000000000, updated: 1700000000000 },
      },
    ],
    pageMessages: () => ({ items: [] }),
  })
  await page.route("**/api/pty*", (route) => {
    expect(new URL(route.request().url()).searchParams.get("location[directory]")).toBe(directory)
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ location: ptyLocation(), data: ptyInfo(ptyID, "Terminal 1") }),
    })
  })
  await page.route(`**/api/pty/${ptyID}*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ location: ptyLocation(), data: ptyInfo(ptyID, "Terminal 1") }),
    }),
  )
  await page.route(`**/api/pty/${ptyID}/connect-token*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({ location: ptyLocation(), data: { ticket: "e2e-ticket", expires_in: 60 } }),
    }),
  )
  await page.addInitScript(() => {
    localStorage.setItem("settings.v3", JSON.stringify({ general: { newLayoutDesigns: true } }))
  })
})

test("quotes selected terminal output into the composer", async ({ page }) => {
  const socket = Promise.withResolvers<WebSocketRoute>()
  await page.routeWebSocket(new RegExp(`/api/pty/${ptyID}/connect`), (ws) => {
    socket.resolve(ws)
  })

  // The terminal reports its size right after the pty connects; that request marks the mount complete.
  const resized = page.waitForRequest(
    (request) => request.method() === "PUT" && new URL(request.url()).pathname === `/api/pty/${ptyID}`,
  )
  await page.goto(`/${base64Encode(directory)}/session/${sessionID}`)
  await expectSessionTitle(page, "Terminal quote")

  const editor = page.locator('[data-component="prompt-input"]')
  const terminal = page.locator('[data-component="terminal"]')
  await page.keyboard.press("Control+Backquote")
  await expect(terminal).toBeVisible()
  const pty = await socket.promise
  await expect(terminal.locator("textarea")).toHaveCount(1)
  await resized

  pty.send("$ bun run build\r\nerror: Cannot find module './config'\r\n")

  const canvas = terminal.locator("canvas").first()
  const box = await canvas.boundingBox()

  if (!box) throw new Error("The terminal has no canvas")
  // From the first output row's start to well into the second.
  await page.mouse.move(box.x + 2, box.y + 4)
  await page.mouse.down()
  await page.mouse.move(box.x + 320, box.y + 26, { steps: 8 })
  await page.mouse.up()

  const toolbar = page.getByRole("toolbar", { name: "Quote selection" })
  await expect(toolbar).toBeVisible()
  await toolbar.getByRole("button", { name: "Quote", exact: true }).click()

  const chips = page.locator('[data-component="prompt-input-v2-attachments"] [data-component="attachment-card-v2"]')
  await expect(chips).toHaveCount(1)
  await expect(chips).toContainText("Terminal")
  await expect(toolbar).toBeHidden()
  await expect(editor).toBeFocused()
})

function ptyLocation() {
  return { directory, project: { id: projectID, directory } }
}

function ptyInfo(id: string, title: string) {
  return { id, title, command: "cmd.exe", args: [], cwd: directory, status: "running", pid: 1 }
}
