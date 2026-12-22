import { GlobalRegistrator } from "@happy-dom/global-registrator"
import { afterAll, beforeAll, expect, test } from "bun:test"
import { render } from "solid-js/web"
import { GenerativeUi } from "./generative-ui"
import { parseGenerativeUi } from "./generative-ui-outline"

beforeAll(() => GlobalRegistrator.register())

afterAll(() => GlobalRegistrator.unregister())

function mount(source: string) {
  const parsed = parseGenerativeUi(source)
  expect(parsed.ok).toBe(true)
  if (!parsed.ok) throw new Error("outline did not parse")
  const host = document.createElement("div")
  const dispose = render(() => <GenerativeUi outline={parsed.outline} />, host)
  return { host, dispose }
}

test("renders native frames, rows, chat, facts, controls and chips", () => {
  const { host, dispose } = mount(
    [
      "row",
      "  box Before",
      "    text One grammar per fence",
      "  arrow",
      "  screen Desktop",
      "    say Alex {voice}: filter Lumen to Hex",
      "    say you: Ship #96",
      "    toggle {on} Microphone",
      "    button {primary} Ship",
      "    chips voice, spoken",
      "    rule",
      "  phone iPhone",
      "    from Harbor",
      "    field Message",
      "box Status",
      "  item {done} Parser · landed",
      "  kv Owner: #108",
      "  kv Status: {proposal} Nothing built · yet",
    ].join("\n"),
  )

  try {
    expect(host.querySelector('[data-slot="generative-ui-row"]')).not.toBeNull()
    expect(host.querySelectorAll('[data-slot="generative-ui-frame"]')).toHaveLength(4)
    expect(host.querySelector('[data-kind="screen"] [data-slot="generative-ui-window-title"]')?.textContent).toBe("Desktop")
    expect(host.querySelector('[data-slot="generative-ui-arrow"] svg')).not.toBeNull()
    expect(host.querySelector('[data-slot="generative-ui-say"][data-side="other"] [data-slot="generative-ui-say-who"]')?.textContent).toBe("Alex")
    expect(host.querySelector('[data-slot="generative-ui-say"][data-side="you"] [data-slot="generative-ui-say-bubble"]')?.textContent).toBe("Ship #96")
    expect(host.querySelector('[data-slot="generative-ui-inline-chip"]')?.textContent).toBe("#96")
    expect(host.querySelector('[data-slot="generative-ui-toggle"]')?.getAttribute("data-on")).toBe("true")
    expect(host.querySelector('[data-slot="generative-ui-button"]')?.getAttribute("data-variant")).toBe("primary")
    expect(Array.from(host.querySelectorAll('[data-slot="generative-ui-chip"]'), (chip) => chip.textContent)).toEqual(["voice", "spoken"])
    expect(host.querySelector('[data-slot="generative-ui-rule"]')).not.toBeNull()
    expect(host.querySelector('[data-slot="generative-ui-from-name"]')?.textContent).toBe("Harbor")
    expect(host.querySelector('[data-slot="generative-ui-field"]')?.textContent).toBe("Message")
    expect(host.querySelector('[data-slot="generative-ui-item"]')?.getAttribute("data-tone")).toBe("done")
    expect(host.querySelector('[data-slot="generative-ui-item"] [data-slot="generative-ui-detail"]')?.textContent).toBe("landed")
    expect(host.querySelectorAll('[data-slot="generative-ui-kv"]')).toHaveLength(2)
    expect(host.querySelector('[data-slot="generative-ui-kv"] [data-slot="generative-ui-mark"]')?.getAttribute("data-tone")).toBe("proposal")
  } finally {
    dispose()
  }
})

test("unknown parts render as quiet text and raw markup stays text", () => {
  const { host, dispose } = mount("buton <img src=x onerror=alert(1)>\nbox\n  text <script>alert(1)</script>")
  try {
    expect(host.querySelector('[data-slot="generative-ui-unknown"]')?.textContent).toBe("buton <img src=x onerror=alert(1)>")
    expect(host.querySelector("img")).toBeNull()
    expect(host.querySelector("script")).toBeNull()
    expect(host.querySelector('[data-slot="generative-ui-text"]')?.textContent).toBe("<script>alert(1)</script>")
  } finally {
    dispose()
  }
})
