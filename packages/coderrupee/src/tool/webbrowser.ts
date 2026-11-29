// Headless browser tool for the CLI, backed by playwright-core.
//
// Sessions are keyed by sessionID and persist across tool calls so the model
// can navigate once and then click/fill/extract/screenshot. Idle sessions are
// swept after 5 minutes, "close" drops them explicitly, and a process-exit
// hook does a best-effort kill of any surviving Chromium child.
//
// playwright-core never downloads browser binaries; if Chromium is missing,
// chromium.launch() fails with "Executable doesn't exist" and we surface the
// `npx playwright install chromium` instruction instead of a stack trace.

import { Effect, Schema } from "effect"
import type { Browser, Page } from "playwright-core"
import * as Tool from "./tool"
import DESCRIPTION from "./webbrowser.txt"
import { isAllowed } from "./web-policy"
import { Config } from "@/config/config"

const IDLE_MS = 5 * 60 * 1000
const PAGE_TIMEOUT_MS = 30_000

export const Parameters = Schema.Struct({
  action: Schema.Literals(["navigate", "click", "fill", "extract", "screenshot", "close"]).annotate({
    description: "navigate: go to url. click: click selector. fill: type value into selector. extract: read text (selector or whole page). screenshot: capture the page. close: shut this session's browser down",
  }),
  url: Schema.optional(
    Schema.String.annotate({
      description: "URL for navigate; optional before click/fill/extract/screenshot to (re)load a page first",
    }),
  ),
  selector: Schema.optional(Schema.String.annotate({ description: "CSS selector for click/fill/extract" })),
  value: Schema.optional(Schema.String.annotate({ description: "Text to type, for action fill" })),
  fullPage: Schema.optional(
    Schema.Boolean.annotate({ description: "Capture the whole scrollable page for screenshots (default: viewport only)" }),
  ),
})

/** Validates and normalizes a tool URL: http(s) only, no fragment, no embedded credentials. */
export function validateUrl(input: string): string {
  const url = input.trim().split("#")[0]
  // throws with the offending input for garbage URLs
  const parsed = new URL(url)
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("URL must start with http:// or https://")
  }
  if (parsed.username || parsed.password) throw new Error("URL must not include credentials")
  return url
}

export function validateSelector(input: string): string {
  const selector = input.trim()
  if (!selector) throw new Error("selector must be a non-empty CSS selector")
  if (selector.length > 1024) throw new Error("selector is too long")
  return selector
}

type Session = { browser: Browser; page: Page; used: number }
const sessions = new Map<string, Session>()
let exitHooked = false

function hookExit() {
  if (exitHooked) return
  exitHooked = true
  process.once("exit", () => {
    for (const session of sessions.values()) {
      // `process()` exists on launched browsers but is absent from playwright-core's typings.
      const launched = session.browser as { process?: () => { kill: (signal?: string) => void } | null }
      launched.process?.()?.kill("SIGKILL")
      void session.browser.close().catch(() => {})
    }
  })
}

function sweepIdle() {
  const now = Date.now()
  for (const [key, session] of sessions) {
    if (now - session.used > IDLE_MS) {
      sessions.delete(key)
      void session.browser.close().catch(() => {})
    }
  }
}

async function launch(sessionID: string): Promise<Session> {
  hookExit()
  let playwright: typeof import("playwright-core")
  try {
    playwright = await import("playwright-core")
  } catch {
    throw new Error("The webbrowser tool needs the playwright-core package, which is not available in this install.")
  }
  let browser: Browser
  try {
    browser = await playwright.chromium.launch({ headless: true })
  } catch (error) {
    if (String(error).includes("Executable doesn't exist")) {
      throw new Error("Playwright's Chromium is not installed. Run `npx playwright install chromium`, then retry.")
    }
    throw error
  }
  const page = await browser.newPage()
  page.setDefaultTimeout(PAGE_TIMEOUT_MS)
  const session: Session = { browser, page, used: Date.now() }
  sessions.set(sessionID, session)
  return session
}

async function ensureSession(sessionID: string): Promise<Session> {
  const existing = sessions.get(sessionID)
  if (existing) {
    existing.used = Date.now()
    return existing
  }
  return launch(sessionID)
}

async function goto(session: Session, url: string) {
  await session.page.goto(url, { waitUntil: "domcontentloaded" })
  session.used = Date.now()
}

type ActionResult = {
  title: string
  output: string
  metadata: { [key: string]: unknown }
  attachment?: { type: "file"; mime: string; url: string }
}

async function apply(
  params: Schema.Schema.Type<typeof Parameters>,
  sessionID: string,
  navigateTo: string | undefined,
): Promise<ActionResult> {
  if (params.action === "close") {
    const session = sessions.get(sessionID)
    if (!session) return { title: "", output: "No open browser session.", metadata: {} }
    sessions.delete(sessionID)
    await session.browser.close()
    return { title: "", output: "Browser closed.", metadata: {} }
  }

  const session = await ensureSession(sessionID)
  if (navigateTo) await goto(session, navigateTo)

  switch (params.action) {
    case "navigate": {
      if (!navigateTo) throw new Error("action navigate requires url")
      return {
        title: session.page.url(),
        output: `Navigated to ${session.page.url()}.`,
        metadata: { url: session.page.url(), pageTitle: await session.page.title() },
      }
    }
    case "click": {
      if (!params.selector) throw new Error("action click requires selector")
      const selector = validateSelector(params.selector)
      await session.page.click(selector)
      return { title: selector, output: `Clicked ${selector}.`, metadata: { url: session.page.url() } }
    }
    case "fill": {
      if (!params.selector) throw new Error("action fill requires selector")
      if (params.value === undefined) throw new Error("action fill requires value")
      const selector = validateSelector(params.selector)
      await session.page.fill(selector, params.value)
      return {
        title: selector,
        output: `Filled ${selector} with ${JSON.stringify(params.value)}.`,
        metadata: { url: session.page.url() },
      }
    }
    case "extract": {
      const selector = params.selector ? validateSelector(params.selector) : "body"
      const text = await session.page.locator(selector).innerText()
      return { title: session.page.url(), output: text, metadata: { url: session.page.url(), selector } }
    }
    case "screenshot": {
      const shot = await session.page.screenshot({ type: "jpeg", quality: 60, fullPage: params.fullPage ?? false })
      return {
        title: session.page.url(),
        output: `Screenshot of ${session.page.url()} captured as an image attachment.`,
        metadata: { url: session.page.url(), fullPage: params.fullPage ?? false },
        attachment: { type: "file", mime: "image/jpeg", url: `data:image/jpeg;base64,${shot.toString("base64")}` },
      }
    }
    default:
      throw new Error(`Unknown action: ${params.action}`)
  }
}

export const WebBrowserTool = Tool.define(
  "webbrowser",
  Effect.gen(function* () {
    const config = yield* Config.Service

    return {
      description: DESCRIPTION,
      parameters: Parameters,
      execute: (params: Schema.Schema.Type<typeof Parameters>, ctx: Tool.Context) =>
        Effect.gen(function* () {
          sweepIdle()
          const navigateTo = params.url ? validateUrl(params.url) : undefined
          if (navigateTo) {
            if (!isAllowed(navigateTo, (yield* config.get()).webPolicy)) {
              throw new Error(`URL is blocked by the project's webPolicy: ${navigateTo}`)
            }
            yield* ctx.ask({
              permission: "webfetch",
              patterns: [navigateTo],
              always: ["*"],
              metadata: { url: navigateTo, tool: "webbrowser" },
            })
          }

          const result = yield* Effect.promise(() => apply(params, ctx.sessionID, navigateTo))
          return {
            title: result.title,
            output: result.output,
            metadata: result.metadata,
            ...(result.attachment ? { attachments: [result.attachment] } : {}),
          }
        }).pipe(Effect.orDie),
    }
  }),
)
