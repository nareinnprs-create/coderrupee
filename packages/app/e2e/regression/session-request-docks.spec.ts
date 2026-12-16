
import { base64Encode } from "@coderrupee/core/util/encode"
import { expect, test, type Page } from "@playwright/test"
import { mockCoderRupeeServer } from "../utils/mock-server"
import { installSseTransport } from "../utils/sse-transport"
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

const directory = "C:/CoderRupee/RequestDocks"
const projectID = "proj_request_docks"
const sessionID = "ses_request_docks"
const title = "Request dock regression"

test("shows a pending question dock", async ({ page }) => {
  const transport = await installSseTransport(page, { server, retry: 20 })
  await mockServer(page, {
    forms: [
      {
        id: "question-request",
        sessionID,
        title: "Implementation",
        metadata: { kind: "question" },
        fields: [
          {
            key: "implementation",
            type: "string",
            title: "Implementation",
            description: "Which implementation should be used?",
            options: [
              { value: "Minimal", label: "Minimal", description: "Use the smallest correct change" },
              { value: "Extended", label: "Extended", description: "Include additional behavior" },
            ],
          },
        ],
      },
    ],
  })

  await page.goto(`/server/${base64Encode(server)}/session/${sessionID}`)
  await transport.waitForConnection()

  const question = page.locator('[data-component="dock-prompt"][data-kind="question"]')
  await expectAppVisible(question)
  await expect(question.getByText("Which implementation should be used?")).toBeVisible()
  await expect(question.getByRole("radio", { name: /Minimal/ })).toBeVisible()
  await expect(question.getByRole("radio", { name: /Extended/ })).toBeVisible()
  await expect(page.locator('[data-component="composer"]')).toHaveCount(0)

  const rejectRequests: string[] = []
  page.on("request", (request) => {
    if (request.method() !== "DELETE") return
    if (new URL(request.url()).pathname === `/api/session/${sessionID}/form/question-request`)
      rejectRequests.push(request.url())
  })

  await question.getByRole("button", { name: "Minimize question" }).click()
  await expect(question).toBeVisible()
  await expect(question.getByText("Which implementation should be used?")).toBeVisible()
  await expect(question.getByText("Select one answer")).toBeHidden()
  await expect(question.getByRole("radio", { name: /Minimal/ })).toBeHidden()
  await expect(question.getByRole("radio", { name: /Extended/ })).toBeHidden()
  await expect(question.getByRole("button", { name: "Dismiss" })).toBeVisible()
  await expect(question.getByRole("button", { name: "Submit" })).toBeVisible()
  await expect(page.locator('[data-component="session-question-dock"]')).toHaveCount(1)
  expect(rejectRequests).toEqual([])

  await question.getByRole("button", { name: "Restore question" }).click()
  await expect(question).toBeVisible()
  await expect(question.getByText("Which implementation should be used?")).toBeVisible()
  await expect(question.getByRole("radio", { name: /Minimal/ })).toBeVisible()
  expect(rejectRequests).toEqual([])

  await question.getByRole("radio", { name: /Minimal/ }).click()
  const reply = page.waitForRequest(
    (request) =>
      request.method() === "POST" &&
      new URL(request.url()).pathname === `/api/session/${sessionID}/form/question-request/reply`,
  )
  await question.getByRole("button", { name: "Submit" }).click()
  expect((await reply).postDataJSON()).toEqual({ answer: { implementation: "Minimal" } })
})

test("shows a pending permission dock", async ({ page }) => {
  await mockServer(page, {
    permissions: [
      {
        id: "permission-request",
        sessionID,
        action: "bash",
        resources: ["git status", "git diff"],
        metadata: {},
        save: [],
      },
    ],
  })

  await page.goto(`/server/${base64Encode(server)}/session/${sessionID}`)

  const permission = page.locator('[data-component="dock-prompt"][data-kind="permission"]')
  await expectAppVisible(permission)
  await expect(permission.getByText("git status")).toBeVisible()
  await expect(permission.getByText("git diff")).toBeVisible()
  await expect(permission.locator('[data-slot="permission-footer-actions"] button')).toHaveCount(3)
  await expect(page.locator('[data-component="composer"]')).toHaveCount(0)

  const reply = page.waitForRequest(
    (request) =>
      request.method() === "POST" &&
      new URL(request.url()).pathname === `/api/session/${sessionID}/permission/permission-request/reply`,
  )
  await permission.getByRole("button", { name: "Allow once" }).click()
  expect((await reply).postDataJSON()).toEqual({ decision: "once" })
})

test("restores the draft caret before typing after a request dock closes", async ({ page }) => {
  const transport = await installSseTransport(page, {
    server: `http://${process.env.PLAYWRIGHT_SERVER_HOST ?? "127.0.0.1"}:${process.env.PLAYWRIGHT_SERVER_PORT ?? "4096"}`,
    retry: 20,
  })
  await mockServer(page, { questions: [] })
  await page.goto(`/server/${base64Encode(server)}/session/${sessionID}`)
  await transport.waitForConnection()
  await expectAppVisible(page.getByRole("textbox", { name: "Prompt" }))

  const editor = page.locator('[data-component="composer-editor"][contenteditable="true"]')
  const draft = "keep the caret at the end"
  await editor.fill(draft)
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
  for (let index = 0; index < 4; index++) await page.keyboard.press("ArrowLeft")
  const cursor = draft.length - 4
  await expect
    .poll(() =>
      editor.evaluate((element) => {
        const selection = window.getSelection()
        if (!selection?.rangeCount || !element.contains(selection.anchorNode)) return -1
        const range = selection.getRangeAt(0).cloneRange()
        range.selectNodeContents(element)
        range.setEnd(selection.anchorNode!, selection.anchorOffset)
        return range.toString().length
      }),
    )
    .toBe(cursor)
  await transport.send({
    directory,
    payload: {
      type: "form.created",
      properties: {
        form: {
          id: "question-caret",
          sessionID,
          title: "Continue",
          metadata: { kind: "question" },
          fields: [
            {
              key: "continue",
              type: "string",
              title: "Continue",
              description: "Continue?",
              options: [{ value: "Yes", label: "Yes", description: "Continue the session" }],
            },
          ],
        },
      },
    },
  })
  const question = page.locator('[data-component="dock-prompt"][data-kind="question"]')
  await expect(question).toBeVisible()
  await expect(editor).toHaveCount(0)

  await transport.send({
    directory,
    payload: { type: "form.cancelled", properties: { sessionID, id: "question-caret" } },
  })
  await expect(question).toHaveCount(0)
  await expect(editor).toBeVisible()
  await page.keyboard.press("x")

  await expect(editor).toHaveText(`${draft.slice(0, cursor)}x${draft.slice(cursor)}`)
})

async function mockServer(
  page: Page,
  requests: {
    permissions?: unknown[]
    forms?: unknown[]
  },
) {
  await mockCoderRupeeServer(page, {
    protocol: "v2",
    directory,
    project: {
      id: projectID,
      worktree: directory,
      vcs: "git",
      name: "request-docks",
      time: { created: 1700000000000, updated: 1700000000000 },
      sandboxes: [],
    },
    provider: {
      all: [
        {
          id: "coderrupee",
          name: "CoderRupee",
          models: {
            "claude-opus-4-6": {
              id: "claude-opus-4-6",
              name: "Claude Opus 4.6",
              limit: { context: 200_000 },
            },
          },
        },
      ],
      connected: ["coderrupee"],
      default: { providerID: "coderrupee", modelID: "claude-opus-4-6" },
    },
    sessions: [
      {
        id: sessionID,
        slug: "request-docks",
        projectID,
        directory,
        title,
        version: "dev",
        time: { created: 1700000000000, updated: 1700000000000 },
      },
    ],
    pageMessages: () => ({ items: [] }),
    permissions: requests.permissions,
  })
  // Pending requests are read from the session-scoped V2 endpoints, which the shared mock does not serve.
  await page.route(/\/api\/session\/[^/]+\/(permission|form)(\/.*)?(\?.*)?$/, (route) => {
    const path = new URL(route.request().url()).pathname
    const method = route.request().method()
    if (method === "GET" && path.endsWith("/permission"))
      return route.fulfill({ json: { data: requests.permissions ?? [] } })
    if (method === "GET" && path.endsWith("/form")) return route.fulfill({ json: { data: requests.forms ?? [] } })
    if (method === "POST" || method === "DELETE") return route.fulfill({ status: 204 })
    return route.fallback()
  })
  await page.addInitScript(() => {
    localStorage.setItem("settings.v3", JSON.stringify({ general: { newLayoutDesigns: true } }))
  })
}
