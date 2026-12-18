
import { expect, test } from "@playwright/test"
import { mockCoderRupeeServer } from "../utils/mock-server"
import { expectAppVisible } from "../utils/waits"

const directory = "C:/CoderRupee/NewProject"
const project = {
  id: "proj_model_selection_flow",
  worktree: directory,
  vcs: "git",
  name: "NewProject",
  time: { created: 1_700_000_000_000, updated: 1_700_000_000_000 },
  sandboxes: [],
}

test("creates a session in a new project, connects CoderRupee Go, and selects its model", async ({ page }) => {
  let connectedGo = false
  const connections: Array<{ integrationID: string; body: unknown }> = []

  await mockCoderRupeeServer(page, {
    directory,
    project,
    provider: () => ({
      all: [
        {
          id: "coderrupee",
          name: "CoderRupee",
          models: {
            "free-model": {
              id: "free-model",
              name: "Free Model",
              cost: { input: 0, output: 0 },
              limit: { context: 200_000 },
            },
          },
        },
        {
          id: "coderrupee-go",
          name: "CoderRupee Go",
          models: {
            "go-model-1": {
              id: "go-model-1",
              name: "Go Model 1",
              cost: { input: 1, output: 1 },
              limit: { context: 200_000 },
            },
          },
        },
      ],
      connected: connectedGo ? ["coderrupee", "coderrupee-go"] : ["coderrupee"],
      default: { providerID: "coderrupee", modelID: "free-model" },
    }),
    integrationMethods: { "coderrupee-go": [{ type: "api", label: "API key" }] },
    onConnectKey: (input) => {
      connections.push(input)
      if (input.integrationID === "coderrupee-go") connectedGo = true
    },
    sessions: [],
    pageMessages: () => ({ items: [] }),
    fileList: () => [],
    findFiles: () => [],
  })
  await page.addInitScript(() => {
    localStorage.setItem("settings.v3", JSON.stringify({ general: { newLayoutDesigns: true } }))
    localStorage.setItem("coderrupee.global.dat:server", JSON.stringify({ projects: { local: [] } }))
  })

  await page.goto("/")
  const addProject = page.locator('[data-action="home-add-project-row"]')
  await expectAppVisible(addProject)
  await addProject.click()
  await page.getByRole("button", { name: "Select folder" }).click()

  await page.locator('[data-action="home-new-session"]').click()
  await expectAppVisible(page.locator('[data-component="composer"]'))

  const modelControl = page.locator('[data-action="composer-model"]')
  await modelControl.click()
  await expect(page.locator('[data-component="dialog-v2"]')).toContainText("Free Model")
  await page.getByRole("button", { name: "Connect an integration" }).click()
  await page.locator('[data-provider-id="coderrupee-go"]').click()
  await page.locator('[data-input="provider-api-key"]').fill("mock-go-api-key")
  await page.locator('[data-action="provider-connect-submit"]').click()
  await expect(page.locator('[data-component="dialog-v2"]')).toContainText("Connected to CoderRupee Go")
  await expect(page.getByRole("radio", { name: "Go Model 1" })).toBeChecked()
  await page.getByRole("button", { name: "Continue" }).click()
  await expect(page.locator('[data-component="dialog-v2"]')).toHaveCount(0)
  expect(connections).toEqual([{ integrationID: "coderrupee-go", body: { key: "mock-go-api-key" } }])

  await expect(modelControl).toHaveAttribute("data-control-type", "dialog")
  await expect(modelControl).toContainText("Go Model 1")
})
