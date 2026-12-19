
import { base64Encode } from "@coderrupee/core/util/encode"
import { expect, test, type Page, type Route } from "@playwright/test"
import { mockCoderRupeeServer } from "../utils/mock-server"
import { expectSessionTitle } from "../utils/waits"

const directory = "C:/CoderRupee/TerminalComposerFocus"
const projectID = "proj_terminal_composer_focus"
const sessionID = "ses_terminal_composer_focus"
const ptyID = "pty_terminal_composer_focus"
const newPtyID = "pty_terminal_composer_focus_new"
const title = "Terminal composer focus"
const server = `http://${process.env.PLAYWRIGHT_SERVER_HOST ?? "127.0.0.1"}:${process.env.PLAYWRIGHT_SERVER_PORT ?? "4096"}`

test.use({ viewport: { width: 1440, height: 900 } })

// Typing routes to the composer unless the open terminal itself is focused.
test("routes typing to the composer unless the open terminal is focused", async ({ page }) => {
  await setup(page)

  await page.goto(sessionHref(sessionID))
  await expectSessionTitle(page, title)
  await openTerminalList(page)

  const composer = page.locator('[data-component="composer-editor"]')
  const terminal = page.locator('[data-component="terminal"]')
  await page.keyboard.press("Control+Backquote")
  await expect(terminal).toBeVisible()
  await expect.poll(() => terminal.evaluate((element) => element.contains(document.activeElement))).toBe(true)

  await page.keyboard.type("x")
  await expect(composer).toHaveText("")

  await page.waitForTimeout(300)
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.keyboard.type("a")

  await expect(composer).toBeFocused()
  await expect(composer).toHaveText("a")
})

test("keeps newer composer focus while an explicit terminal open finishes", async ({ page }) => {
  const ghostty = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  await page.route(/ghostty-web/, async (route) => {
    ghostty.resolve()
    await release.promise
    await route.continue()
  })

  await setup(page)
  await page.goto(sessionHref(sessionID))
  await expectSessionTitle(page, title)
  await openTerminalList(page)

  const composer = page.locator('[data-component="composer-editor"]')
  const terminal = page.locator('[data-component="terminal"]')
  await page.keyboard.press("Control+Backquote")
  await expect(terminal).toBeVisible()
  await ghostty.promise
  await composer.click()
  await expect(composer).toBeFocused()

  release.resolve()
  await expect(terminal.locator("textarea")).toHaveCount(1)
  await page.waitForTimeout(50)
  await expect(composer).toBeFocused()
})

test("focuses a terminal created from the command palette", async ({ page }) => {
  const terminals = [ptyInfo(ptyID, "Terminal 1")]
  await setup(page, {
    onTerminalRoute(route) {
      if (route.request().method() === "GET") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          headers: { "access-control-allow-origin": "*" },
          body: JSON.stringify({ location: ptyLocation(), data: terminals }),
        })
      }
      const created = ptyInfo(newPtyID, "Terminal 2")
      terminals.push(created)
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { "access-control-allow-origin": "*" },
        body: JSON.stringify({ location: ptyLocation(), data: created }),
      })
    },
  })

  await page.goto(sessionHref(sessionID))
  await expectSessionTitle(page, title)
  await openTerminalList(page)

  const composer = page.locator('[data-component="composer-editor"]')
  const terminal = page.locator('[data-component="terminal"]')
  await page.keyboard.press("Control+Backquote")
  await expect(terminal.locator("textarea")).toHaveCount(1)
  await composer.click()
  await expect(composer).toBeFocused()

  await page.keyboard.press("Control+Shift+P")
  await page.getByRole("combobox").fill("New terminal")
  await page.keyboard.press("Enter")
  await expect(page.getByRole("tab", { name: "Terminal 2" })).toHaveAttribute("aria-selected", "true")
  await expect
    .poll(() => page.evaluate(() => !!document.activeElement?.closest('[data-component="terminal"]')), { timeout: 20_000 })
    .toBe(true)
})

// Opens the side panel so the session's existing terminals load and list their tabs before a shortcut acts on them.
async function openTerminalList(page: Page) {
  await page.getByRole("button", { name: "Toggle review" }).click()
  await expect(page.getByRole("tab", { name: "Terminal 1" })).toBeVisible()
}

function sessionHref(sessionID: string) {
  return `/server/${base64Encode(server)}/session/${sessionID}`
}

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

type SetupOptions = {
  /** Serve the per-session terminal list/create endpoint instead of the default one-terminal inventory. */
  onTerminalRoute?: (route: Route) => Promise<unknown>
}

async function setup(page: Page, options: SetupOptions = {}) {
  await mockCoderRupeeServer(page, {
    protocol: "v2",
    directory,
    project: {
      id: projectID,
      worktree: directory,
      vcs: "git",
      name: "terminal-composer-focus",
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
        slug: "terminal-composer-focus",
        projectID,
        directory,
        title,
        version: "dev",
        time: { created: 1700000000000, updated: 1700000000000 },
      },
    ],
    pageMessages: () => ({ items: [] }),
  })

  await page.route("**/api/experimental/session/*/terminal", (route) =>
    options.onTerminalRoute
      ? options.onTerminalRoute(route)
      : route.fulfill({
          status: 200,
          contentType: "application/json",
          headers: { "access-control-allow-origin": "*" },
          body: JSON.stringify({
            location: ptyLocation(),
            data: route.request().method() === "POST" ? ptyInfo(ptyID, "Terminal 1") : [ptyInfo(ptyID, "Terminal 1")],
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
        data: { info: ptyInfo(ptyID, "Terminal 1"), text: "", checkpoint: "", cursor: { x: 0, y: 0 } },
      }),
    }),
  )
  await page.routeWebSocket(new RegExp(`/api/experimental/persistent-pty/(${ptyID}|${newPtyID})/connect`), () => undefined)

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


