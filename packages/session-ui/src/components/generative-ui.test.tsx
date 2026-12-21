import { GlobalRegistrator } from "@happy-dom/global-registrator"
import { afterAll, beforeAll, expect, test } from "bun:test"
import { render } from "solid-js/web"
import { GenerativeUi } from "./generative-ui"
import { parseGenerativeUi } from "./generative-ui-outline"

beforeAll(() => GlobalRegistrator.register())

afterAll(() => GlobalRegistrator.unregister())

test("renders native frames, statuses, facts, rows and chats", () => {
  const parsed = parseGenerativeUi(
    [
      "title: Release",
      "status: success | Deployed",
      "facts:",
      "- Tests: 128 passed",
      "rows:",
      "- [check] Build | passed",
      "chat:",
      "- user: Ship it?",
      "- assistant: Yes.",
    ].join("\n"),
  )

  expect(parsed.ok).toBe(true)
  if (!parsed.ok) return

  const host = document.createElement("div")
  const dispose = render(() => <GenerativeUi outline={parsed.outline} />, host)

  try {
    expect(host.querySelector('[data-slot="generative-ui-title"]')?.textContent).toBe("Release")
    expect(host.querySelector('[data-slot="generative-ui-status"]')?.getAttribute("data-tone")).toBe("success")
    expect(host.querySelector('[data-slot="generative-ui-facts"]')?.textContent).toContain("Tests")
    expect(host.querySelectorAll('[data-slot="generative-ui-row"]')).toHaveLength(1)
    expect(host.querySelector('[data-slot="generative-ui-chat-message"][data-role="user"]')?.textContent).toBe(
      "Ship it?",
    )
    expect(host.querySelector('[data-slot="generative-ui-chat-message"][data-role="assistant"]')?.textContent).toBe(
      "Yes.",
    )
  } finally {
    dispose()
  }
})
