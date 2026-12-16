
import { expect, test, type Page } from "@playwright/test"
import { base64Encode } from "@coderrupee/core/util/encode"
import { mockCoderRupeeServer } from "../utils/mock-server"
import { expectAppVisible } from "../utils/waits"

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


test.use({ viewport: { width: 1440, height: 900 } })

const server = `http://${process.env.PLAYWRIGHT_SERVER_HOST ?? "127.0.0.1"}:${process.env.PLAYWRIGHT_SERVER_PORT ?? "4096"}`

const directory = "C:/CoderRupee/PromptThinkingLevelRegression"
const projectID = "proj_prompt_thinking_level_regression"
const sessionID = "ses_prompt_thinking_level_regression"

// The V2 catalog shapes the composer reads: one provider with one model exposing a single variant.
const provider = { id: "coderrupee", name: "CoderRupee", activation: "enabled", package: "@coderrupee/ai" }
const model = {
  id: "thinking-model",
  modelID: "thinking-model",
  providerID: "coderrupee",
  name: "Thinking Model",
  capabilities: { tools: true, input: ["text"], output: ["text"] },
  variants: [{ id: "high" }],
  time: { released: 0 },
  cost: [],
  status: "active",
  enabled: true,
  limit: { context: 200_000, output: 8_000 },
}

test("shows the V2 thinking level control while relevant", async ({ page }) => {
  await mockCoderRupeeServer(page, {
    directory,
    project: {
      id: projectID,
      worktree: directory,
      vcs: "git",
      name: "prompt-thinking-level-regression",
      time: { created: 1700000000000, updated: 1700000000000 },
      sandboxes: [],
    },
    provider: {
      all: [
        {
          id: "coderrupee",
          name: "CoderRupee",
          models: {
            "thinking-model": {
              id: "thinking-model",
              name: "Thinking Model",
              limit: { context: 200_000 },
              variants: { high: {} },
            },
          },
        },
      ],
      connected: ["coderrupee"],
      default: { providerID: "coderrupee", modelID: "thinking-model" },
    },
    sessions: [
      {
        id: sessionID,
        slug: "prompt-thinking-level-regression",
        projectID,
        directory,
        title: "Prompt thinking level regression",
        version: "dev",
        model: { id: "thinking-model", providerID: "coderrupee" },
        time: { created: 1700000000000, updated: 1700000000000 },
      },
    ],
    pageMessages: () => ({ items: [] }),
  })
  // The V2 composer reads its catalog from the V2 endpoints, which the shared mock does not serve.
  await page.route(/\/api\/(provider|model)(\?.*)?$/, (route) =>
    route.fulfill({
      json: {
        location: { directory },
        data: new URL(route.request().url()).pathname.endsWith("/provider") ? [provider] : [model],
      },
    }),
  )
  await page.addInitScript(() => {
    localStorage.setItem("settings.v3", JSON.stringify({ general: { newLayoutDesigns: true } }))
  })

  await page.goto(`/server/${base64Encode(server)}/session/${sessionID}`)
  const composer = page.locator('[data-component="composer"]')
  const input = composer.locator('[data-component="composer-editor"]')
  const control = composer.getByRole("button", { name: "Choose model variant" })
  await expectAppVisible(composer)

  await idleComposer(page)
  await expect(control).toBeVisible()

  // The default variant chip only accepts pointer input while the composer is hovered.
  await composer.hover()
  await control.click()
  const high = page.getByRole("menuitemradio", { name: "high" })
  await expect(high).toBeVisible()
  await page.mouse.move(0, 0)
  await expect(control).toBeVisible()
  await expect(high).toBeVisible()
  await high.click()

  await idleComposer(page)
  await input.focus()
  await expect(control).toBeVisible()

  await idleComposer(page)
  await expect(control).toBeVisible()
})

async function idleComposer(page: Page) {
  await page.mouse.move(0, 0)
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
}
