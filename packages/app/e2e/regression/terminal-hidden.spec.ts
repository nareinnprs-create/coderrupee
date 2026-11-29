import { base64Encode } from "@coderrupee/core/util/encode"
import { expect, test, type Page } from "@playwright/test"
import { mockCoderRupeeServer } from "../utils/mock-server"
import { expectSessionTitle } from "../utils/waits"

const directory = "C:/CoderRupee/HiddenTerminalRegression"
const projectID = "proj_hidden_terminal_regression"
const sessionID = "ses_hidden_terminal_regression"
const title = "Hidden terminal regression"
const ptyID = "pty_hidden_terminal"
const server = `http://${process.env.PLAYWRIGHT_SERVER_HOST ?? "127.0.0.1"}:${process.env.PLAYWRIGHT_SERVER_PORT ?? "4096"}`

test.use({ viewport: { width: 1400, height: 900 } })

// Toggling the terminal closed keeps its session's terminal on the server; reopening reattaches
// to the same pty instead of creating a second one, across viewport resizes.
test("keeps a session's terminal across toggle and resize", async ({ page }) => {
  const { created } = await setup(page)

  await page.goto(sessionHref(sessionID))
  await expectSessionTitle(page, title)

  await page.keyboard.press("Control+Backquote")
  const terminal = page.locator('[data-component="terminal"]')
  await expect(terminal).toBeVisible()
  await expect.poll(() => created.length).toBe(1)

  await page.keyboard.press("Control+Backquote")
  await expect(terminal).toBeHidden()

  await page.setViewportSize({ width: 1200, height: 700 })
  await expect(terminal).toBeHidden()

  await page.keyboard.press("Control+Backquote")
  await expect(terminal).toBeVisible()
  // Reopening lists the terminal the server still runs; nothing created a second one.
  await expect.poll(() => created.length).toBe(1)
})

function sessionHref(sessionID: string) {
  return `/server/${base64Encode(server)}/session/${sessionID}`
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

async function setup(page: Page) {
  await mockCoderRupeeServer(page, {
    protocol: "v2",
    directory,
    project: {
      id: projectID,
      worktree: directory,
      vcs: "git",
      name: "hidden-terminal-regression",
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
        slug: "hidden-terminal-regression",
        projectID,
        directory,
        title,
        version: "dev",
        time: { created: 1700000000000, updated: 1700000000000 },
      },
    ],
    pageMessages: () => ({ items: [] }),
  })

  // Opening the panel auto-creates the session's first terminal; listing reflects the server's state.
  const created: string[] = []
  await page.route("**/api/experimental/session/*/terminal", (route) => {
    if (route.request().method() === "POST") {
      created.push(ptyID)
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { "access-control-allow-origin": "*" },
        body: JSON.stringify({ location: ptyLocation(), data: ptyInfo() }),
      })
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({ location: ptyLocation(), data: created.map(() => ptyInfo()) }),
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

  return { created }
}
