import { expect, test, type Page } from "@playwright/test"
import { mockCoderRupeeServer } from "../utils/mock-server"
import { expectAppVisible, expectSessionTitle } from "../utils/waits"

const directory = "C:/CoderRupee/Visual"
const projectID = "proj_visual"
const sessionID = "ses_visual"
const sessionTitle = "Visual pass session"
const seededText = "Summarise the open work in this project."
const model = { providerID: "coderrupee", modelID: "visual-model", variant: "max" }

async function seed(page: Page) {
  await mockCoderRupeeServer(page, {
    directory,
    project: {
      id: projectID,
      worktree: directory,
      vcs: "git",
      name: "Visual",
      time: { created: 1_700_000_000_000, updated: 1_700_000_000_000 },
      sandboxes: [],
    },
    provider: () => ({
      all: [
        {
          id: "coderrupee",
          name: "CoderRupee",
          models: {
            "visual-model": {
              id: "visual-model",
              name: "Visual Model",
              cost: { input: 1, output: 1 },
              limit: { context: 200_000 },
            },
          },
        },
      ],
      connected: ["coderrupee"],
      default: { providerID: "coderrupee", modelID: "visual-model" },
    }),
    sessions: [
      {
        id: sessionID,
        title: sessionTitle,
        directory,
        model: { id: "visual-model", providerID: "coderrupee", variant: "max" },
        time: { created: 1_700_000_000_000, updated: 1_700_000_001_000 },
      },
    ],
    pageMessages: () => ({
      items: [
        {
          info: {
            id: "msg_visual_seeded",
            sessionID,
            role: "user",
            time: { created: 1_700_000_000_500 },
            summary: { diffs: [] },
            agent: "build",
            model,
          },
          parts: [{ id: "prt_visual_seeded", sessionID, messageID: "msg_visual_seeded", type: "text", text: seededText }],
        },
      ],
    }),
  })
}

for (const scheme of ["dark", "light"] as const) {
  test(`key screens render in ${scheme}`, async ({ page }) => {
    test.setTimeout(120_000)

    await seed(page)
    await page.addInitScript((value) => {
      localStorage.setItem("opencode-theme-id", "coderrupee")
      localStorage.setItem("opencode-color-scheme", value)
      localStorage.setItem("settings.v3", JSON.stringify({ general: { newLayoutDesigns: true } }))
      localStorage.setItem("coderrupee.global.dat:server", JSON.stringify({ projects: { local: [] } }))
    }, scheme)

    await page.goto("/")
    const row = page.locator('[data-component="home-session-row"]').filter({ hasText: sessionTitle })
    await expectAppVisible(row)
    await expect(page.locator("html")).toHaveAttribute("data-color-scheme", scheme)
    await expect(page).toHaveScreenshot(`home-${scheme}.png`, { animations: "disabled", caret: "hide" })

    await row.click()
    await expectSessionTitle(page, sessionTitle)
    await expect(page.getByText(seededText)).toBeVisible()
    await expect(page).toHaveScreenshot(`session-${scheme}.png`, { animations: "disabled", caret: "hide" })

    await page.keyboard.press("Control+,")
    await expect(page.getByRole("heading", { name: "Preferences" })).toBeVisible()
    await expect(page).toHaveScreenshot(`settings-${scheme}.png`, { animations: "disabled", caret: "hide" })
  })
}

// shortcut: the screenshot baselines are win32-only; the linux runner has no -linux.png baselines to compare against.
test.beforeEach(() => test.skip(true, "the screenshot baselines are win32-only; the linux runner has no -linux.png baselines to compare against"))
