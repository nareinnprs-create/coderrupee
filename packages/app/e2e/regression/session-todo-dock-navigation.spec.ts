import { base64Encode } from "@coderrupee/core/util/encode"
import { expect, test, type Page } from "@playwright/test"
import { mockCoderRupeeServer } from "../utils/mock-server"
import { installSseTransport } from "../utils/sse-transport"
import { expectSessionTitle } from "../utils/waits"

const directory = "C:/CoderRupee/TodoDockNavigation"
const projectID = "proj_todo_dock_navigation"
const sourceID = "ses_todo_dock_source"
const otherID = "ses_todo_dock_other"
const sourceTitle = "Todo dock animation"
const otherTitle = "Separate session"
const server = `http://${process.env.PLAYWRIGHT_SERVER_HOST ?? "127.0.0.1"}:${process.env.PLAYWRIGHT_SERVER_PORT ?? "4096"}`

const activeTodos = [
  { id: "todo-1", content: "Receive todos in the active session", status: "completed", priority: "high" },
  { id: "todo-2", content: "Keep the dock visible across tabs", status: "completed", priority: "high" },
  { id: "todo-3", content: "Close after the final todo", status: "in_progress", priority: "high" },
]

type EventPayload = {
  directory: string
  payload: Record<string, unknown>
}

let eventSequence = 0

const nextEventID = (label: string) => `evt_todo_${label}_${++eventSequence}`

const assistantMessageID = (sessionID: string) => `msg_${sessionID}_b_assistant`
const userMessageID = (sessionID: string) => `msg_${sessionID}_a_user`
const todoToolID = (sessionID: string) => `prt_todo_${sessionID}`

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" })

test("shows the todo pill lifecycle without replaying it across session tabs", async ({ page }) => {
  test.setTimeout(90_000)
  const sessionStatus: Record<string, { type: "busy" | "idle" }> = {}
  const transport = await installSseTransport<EventPayload>(page, { server, retry: 20 })

  await mockCoderRupeeServer(page, {
    directory,
    project: {
      id: projectID,
      worktree: directory,
      vcs: "git",
      name: "todo-dock-navigation",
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
    sessions: [session(sourceID, sourceTitle, 1700000000000), session(otherID, otherTitle, 1700000001000)],
    pageMessages: (sessionID) => ({ items: messages(sessionID) }),
    sessionStatus: () => sessionStatus,
  })
  await page.route(/\/api\/config(\?|$)/, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify([{ type: "document", info: { experimental: { todo: true } } }]),
    }),
  )
  await configurePage(page)

  await page.goto(sessionHref(sourceID))
  await transport.waitForConnection()
  await expectSessionTitle(page, sourceTitle)
  await expect(page.getByText("Plan ready", { exact: true })).toBeVisible()
  const pill = page.locator('[data-component="session-todo-pill"]')
  const button = pill.locator('[data-slot="session-todo-pill"]')
  await expect(pill).toHaveCount(0)

  sessionStatus[sourceID] = { type: "busy" }
  await transport.send(statusEvent(sourceID, "busy"))
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible()
  await expect(pill).toHaveCount(0)

  await transport.send(toolCalledEvent(sourceID, activeTodos))
  await transport.send(toolSuccessEvent(sourceID))
  await expect(pill).toBeVisible()
  await expect(button).toHaveAttribute("aria-label", "2 of 3 todos done")
  await expect(button).toContainText("Close after the final todo")
  await expect(button.locator('[data-slot="session-todo-glyph"]')).toHaveAttribute("data-status", "in_progress")

  await switchSession(page, otherID, otherTitle)
  await expect(pill).toHaveCount(0)

  await switchSession(page, sourceID, sourceTitle)
  await expect(pill).toBeVisible()
  await expect(button).toHaveAttribute("aria-label", "2 of 3 todos done")
  await expect(button).toContainText("Close after the final todo")

  const completedTodos = activeTodos.map((todo) => ({ ...todo, status: "completed" }))
  await transport.send(toolCalledEvent(sourceID, completedTodos))
  await transport.send(toolSuccessEvent(sourceID))
  await expect(pill).toHaveCount(0)

  await transport.send(toolCalledEvent(sourceID, []))
  await transport.send(toolSuccessEvent(sourceID))
  await expect(pill).toHaveCount(0)

  await switchSession(page, otherID, otherTitle)
  await expect(pill).toHaveCount(0)
  await switchSession(page, sourceID, sourceTitle)
  await expect(pill).toHaveCount(0)
})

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

function messages(sessionID: string) {
  const userID = userMessageID(sessionID)
  const assistantID = assistantMessageID(sessionID)
  const toolID = todoToolID(sessionID)

  return [
    {
      info: {
        id: userID,
        sessionID,
        role: "user",
        time: { created: 1700000000000 },
        summary: { diffs: [] },
        agent: "build",
        model: { providerID: "coderrupee", modelID: "claude-opus-4-6" },
      },
      parts: [
        {
          id: `prt_${sessionID}_user_text`,
          sessionID,
          messageID: userID,
          type: "text",
          text: "Track the plan.",
        },
      ],
    },
    {
      info: {
        id: assistantID,
        sessionID,
        role: "assistant",
        parentID: userID,
        time: { created: 1700000001000, completed: 1700000002000 },
        modelID: "claude-opus-4-6",
        providerID: "coderrupee",
        mode: "build",
        agent: "build",
        path: { cwd: directory, root: directory },
        cost: 0,
        tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
      },
      parts: [
        {
          id: `prt_${sessionID}_assistant_text`,
          sessionID,
          messageID: assistantID,
          type: "text",
          text: "Plan ready",
        },
        {
          id: toolID,
          sessionID,
          messageID: assistantID,
          type: "tool",
          callID: `call_${sessionID}`,
          tool: "todowrite",
          state: {
            status: "completed",
            input: { todos: [] },
            output: "",
            title: "todowrite",
            metadata: {},
            time: { start: 1700000001000, end: 1700000002000 },
          },
        },
      ],
    },
  ]
}

function statusEvent(sessionID: string, type: "busy" | "idle"): EventPayload {
  return {
    directory,
    payload: {
      id: nextEventID("status"),
      type: "session.status",
      properties: { sessionID, status: { type } },
    },
  }
}

function toolCalledEvent(sessionID: string, todos: typeof activeTodos): EventPayload {
  return {
    directory,
    payload: {
      id: nextEventID("tool_called"),
      type: "session.tool.called",
      properties: {
        sessionID,
        assistantMessageID: assistantMessageID(sessionID),
        id: todoToolID(sessionID),
        callID: `call_${sessionID}`,
        input: { todos },
        executed: true,
      },
    },
  }
}

function toolSuccessEvent(sessionID: string): EventPayload {
  return {
    directory,
    payload: {
      id: nextEventID("tool_success"),
      type: "session.tool.success",
      properties: {
        sessionID,
        assistantMessageID: assistantMessageID(sessionID),
        id: todoToolID(sessionID),
        callID: `call_${sessionID}`,
        structured: {},
        metadata: {},
        content: [{ type: "text", text: "Updated todos" }],
        provider: { executed: true },
      },
    },
  }
}

async function configurePage(page: Page) {
  await page.addInitScript(
    ({ directory, dirBase64, server, sessionIDs }) => {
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
        JSON.stringify(sessionIDs.map((sessionId) => ({ type: "session", server, dirBase64, sessionId }))),
      )
    },
    { directory, dirBase64: base64Encode(directory), server, sessionIDs: [sourceID, otherID] },
  )
}

function sessionHref(sessionID: string) {
  return `/server/${base64Encode(server)}/session/${sessionID}`
}

async function switchSession(page: Page, sessionID: string, title: string) {
  const href = sessionHref(sessionID)
  const tab = page.locator(`[data-slot="titlebar-tabs"] a[href="${href}"]`).first()
  await expect(tab).toBeVisible()
  await tab.click()
  await expectSessionTitle(page, title)
}
