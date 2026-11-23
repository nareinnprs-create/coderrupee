import { base64Encode } from "@coderrupee/core/util/encode"
import { expect, test, type Page } from "@playwright/test"
import { mockCoderRupeeServer } from "../utils/mock-server"
import { expectSessionTitle } from "../utils/waits"

const directory = "C:/CoderRupee/TerminalTabSwitch"
const projectID = "proj_terminal_tab_switch"
const sessionA = "ses_terminal_tab_a"
const sessionB = "ses_terminal_tab_b"
const titleA = "Alpha session"
const titleB = "Beta session"
const ptyID = "pty_tab_switch"
const server = `http://${process.env.PLAYWRIGHT_SERVER_HOST ?? "127.0.0.1"}:${process.env.PLAYWRIGHT_SERVER_PORT ?? "4096"}`

test.use({ viewport: { width: 1440, height: 900 } })

// A terminal belongs to the session that owns it: switching session tabs leaves the first session's terminal running
// on the server, and coming back reattaches to that terminal instead of creating a second one.
test("keeps a session's terminal on the server when switching session tabs", async ({ page }) => {
  const { connections, terminals } = await setup(page)

  await page.goto(sessionHref(sessionA))
  await expectSessionTitle(page, titleA)

  await page.keyboard.press("Control+Backquote")
  const terminal = page.locator('[data-component="terminal"]')
  await expect(terminal).toBeVisible()
  await expect.poll(() => connections.length).toBe(1)
  const connection = new URL(connections[0]!)
  expect(connection.pathname).toBe(`/api/experimental/persistent-pty/${ptyID}/connect`)
  expect(connection.searchParams.get("ticket")).toBe("e2e-ticket")

  // The other session keeps its own tabs, so no terminal shows there.
  await switchTab(page, titleB)
  await expectSessionTitle(page, titleB)
  await expect(terminal).toHaveCount(0)

  await switchTab(page, titleA)
  await expectSessionTitle(page, titleA)
  await expect(terminal).toBeVisible()
  await expect.poll(() => connections.length).toBe(2)
  // Coming back lists the terminal the server still runs; nothing created a second one.
  expect(terminals.get(sessionA)).toHaveLength(1)
})

async function switchTab(page: Page, title: string) {
  await page.locator("[data-titlebar-tab-slot]", { hasText: title }).click()
}

async function setup(page: Page) {
  await mockCoderRupeeServer(page, {
    protocol: "v2",
    directory,
    project: {
      id: projectID,
      worktree: directory,
      vcs: "git",
      name: "terminal-tab-switch",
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
    sessions: [session(sessionA, titleA, 1700000000000), session(sessionB, titleB, 1700000001000)],
    pageMessages: () => ({ items: [] }),
  })
  // Terminals are created and listed per session; a created one stays listed, as the server keeps it.
  const terminals = new Map<string, ReturnType<typeof ptyInfo>[]>()
  await page.route("**/api/experimental/session/*/terminal", (route) => {
    const url = new URL(route.request().url())
    const sessionID = url.pathname.split("/")[4]!
    const listed = terminals.get(sessionID) ?? []

    if (route.request().method() === "POST") {
      const created = ptyInfo(sessionID)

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
        data: { info: ptyInfo(), text: "", checkpoint: "", cursor: { x: 0, y: 0 } },
      }),
    }),
  )
  const connections: string[] = []
  await page.routeWebSocket(new RegExp(`/api/experimental/persistent-pty/${ptyID}/connect`), (ws) => {
    connections.push(ws.url())
  })

  await page.addInitScript(
    ({ directory, server, sessions }) => {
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
        JSON.stringify(sessions.map((sessionId: string) => ({ type: "session", server, sessionId }))),
      )
    },
    { directory, server, sessions: [sessionA, sessionB] },
  )
  return { connections, terminals }
}

function session(id: string, title: string, created: number) {
  return {
    id,
    slug: id,
    projectID,
    directory,
    title,
    version: "dev",
    time: { created, updated: created },
  }
}

function sessionHref(sessionID: string) {
  return `/server/${base64Encode(server)}/session/${sessionID}`
}

function ptyLocation() {
  return { directory, project: { id: projectID, directory } }
}

function ptyInfo(sessionID = sessionA) {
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
