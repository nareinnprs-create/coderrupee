import { base64Encode } from "@coderrupee/core/util/encode"
import { expect, test } from "@playwright/test"
import { liveEventStream } from "../utils/event-stream"
import { mockCoderRupeeServer } from "../utils/mock-server"
import { expectSessionTitle } from "../utils/waits"

const directory = "C:/CoderRupee/TerminalQuote"
const projectID = "proj_terminal_quote"
const sessionID = "ses_terminal_quote"
const ptyID = "pty_terminal_quote"
const server = `http://${process.env.PLAYWRIGHT_SERVER_HOST ?? "127.0.0.1"}:${process.env.PLAYWRIGHT_SERVER_PORT ?? "4096"}`

test.use({ viewport: { width: 1440, height: 900 } })

test.beforeEach(async ({ page }) => {
  await liveEventStream().ready
  await mockCoderRupeeServer(page, {
    protocol: "v2",
    liveEvents: true,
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
  // Terminals are created and listed per session; a created one stays listed, as the server keeps it.
  const terminals = new Map<string, ReturnType<typeof ptyInfo>[]>()
  await page.route("**/api/experimental/session/*/terminal", (route) => {
    const url = new URL(route.request().url())
    const sessionID = url.pathname.split("/")[4]!
    const listed = terminals.get(sessionID) ?? []

    if (route.request().method() === "POST") {
      const created = ptyInfo(ptyID, "Terminal 1")

      terminals.set(sessionID, [...listed, created])

      return route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { "access-control-allow-origin": "*" },
        body: JSON.stringify({ location: ptyLocation(), data: created }),
      })
    }

    return route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({ location: ptyLocation(), data: listed }),
    })
  })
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
        data: { info: ptyInfo(ptyID, "Terminal 1"), text: "", checkpoint: "", cursor: { x: 0, y: 0 } },
      }),
    }),
  )
  await page.addInitScript(() => {
    localStorage.setItem("settings.v3", JSON.stringify({ general: { newLayoutDesigns: true } }))
  })
})

test("quotes selected terminal output into the composer", async ({ page }) => {
  const socket = Promise.withResolvers<WebSocketRoute>()
  await page.routeWebSocket(new RegExp(`/api/experimental/persistent-pty/${ptyID}/connect`), (ws) => {
    socket.resolve(ws)
  })

  await page.goto(`/server/${base64Encode(server)}/session/${sessionID}`)
  await expectSessionTitle(page, "Terminal quote")

  const terminal = page.locator('[data-component="terminal"]')
  await page.keyboard.press("Control+Backquote")
  await expect(terminal).toBeVisible()
  const pty = await socket.promise
  await expect(terminal.locator("textarea")).toHaveCount(1)

  pty.send(Buffer.from("$ bun run build\r\nerror: Cannot find module './config'\r\n"))

  const canvas = terminal.locator("canvas").first()
  const box = await canvas.boundingBox()

  if (!box) throw new Error("The terminal has no canvas")
  const toolbar = page.getByRole("toolbar", { name: "Quote selection" })

  // Selecting is read-only, so a slow first paint may take another pass; the toolbar is the signal that it landed.
  await expect
    .poll(
      async () => {
        if (await toolbar.isVisible()) return true

        // From the first output row's start to well into the second.
        await page.mouse.move(box.x + 2, box.y + 4)
        await page.mouse.down()
        await page.mouse.move(box.x + 320, box.y + 26, { steps: 8 })
        await page.mouse.up()

        return toolbar.isVisible()
      },
      { timeout: 20_000, intervals: [500, 1_000] },
    )
    .toBe(true)
  await toolbar.getByRole("button", { name: "Quote", exact: true }).click()

  const chips = page.locator('[data-component="composer-attachments"]').getByRole("button", { name: /Terminal/ })
  await expect(chips).toHaveCount(1)
  await expect(chips).toContainText("Terminal")
  await expect(toolbar).toBeHidden()
})

function ptyLocation() {
  return { directory, project: { id: projectID, directory } }
}

function ptyInfo(id: string, title: string) {
  return {
    id,
    title,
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
