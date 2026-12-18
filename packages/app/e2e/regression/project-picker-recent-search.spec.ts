
import { expect, test } from "@playwright/test"
import type { Page } from "@playwright/test"
import { fixture, pageMessages } from "../smoke/session-timeline.fixture"
import { mockCoderRupeeServer } from "../utils/mock-server"
import { expectAppVisible } from "../utils/waits"

const NAMES = ["alpha-service", "bravo-web", "charlie-api", "delta-tools", "echo-infra", "foxtrot-docs"]
const worktrees = NAMES.map((name) => `/coderrupee-demo/${name}`)

// The sixth project sits outside the five-item recent cap, so it is only reachable through the
// picker's directory search instead of the pre-truncated recent list.
const OUTSIDE_CAP = "foxtrot-docs"

// The picker's recent list renders its own buttons; suggestions and the sidebar project list do not share the class.
const recentRows = (page: Page) => page.locator(".directory-picker-recent-item")
const suggestion = (page: Page, name: string) => page.locator(`[data-directory-path*="${name}"]`)

async function openProjectDialog(page: Page, findFiles: (input: { query: string }) => unknown = () => []) {
  const projects = NAMES.map((name, index) => ({
    id: `proj_${name}`,
    worktree: worktrees[index]!,
    vcs: "git",
    name,
    time: { created: 1_700_000_000_000 + index, updated: 1_700_000_000_000 + index, active: 1_700_000_000_000 + index },
    sandboxes: [],
  }))
  await mockCoderRupeeServer(page, {
    sessions: fixture.sessions,
    provider: fixture.provider,
    directory: fixture.directory,
    project: fixture.project,
    pageMessages,
    fileList: () => [],
    findFiles,
  })
  // The server lists all known projects and resolves the picker's location; the picker decides what to show.
  await page.route("**/*", (route) => {
    const path = new URL(route.request().url()).pathname
    const body =
      path === "/api/project" || path === "/project"
        ? projects
        : path === "/api/location"
          ? { directory: fixture.directory, project: { id: fixture.project.id, directory: fixture.directory } }
          : undefined
    if (body === undefined) return route.fallback()
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify(body),
    })
  })
  await page.goto("/")
  const add = page.getByRole("button", { name: "Add project" }).first()
  await expectAppVisible(add)
  await add.click()
  await expect(recentRows(page)).toHaveCount(5)
  return page.getByRole("combobox")
}

test("searches matching directories beyond the idle recent list", async ({ page }) => {
  const search = await openProjectDialog(page, ({ query }) => (query.includes("foxtrot") ? [OUTSIDE_CAP] : []))
  await expect(suggestion(page, OUTSIDE_CAP)).toHaveCount(0)
  await expect(recentRows(page).filter({ hasText: OUTSIDE_CAP })).toHaveCount(0)

  await search.fill("foxtrot")

  await expect(suggestion(page, OUTSIDE_CAP)).toHaveCount(1)
})

test("still caps the idle recent list at five projects", async ({ page }) => {
  await openProjectDialog(page)

  await expect(recentRows(page).filter({ hasText: NAMES[4]! })).toHaveCount(1)
  await expect(recentRows(page).filter({ hasText: OUTSIDE_CAP })).toHaveCount(0)
})
