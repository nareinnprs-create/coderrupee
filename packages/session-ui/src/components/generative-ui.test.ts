import { describe, expect, test } from "bun:test"
import { parseGenerativeUi } from "./generative-ui-outline"

const markdownOutline = [
  "title: Release status",
  "description: Checks for version 2.4.1",
  "status: success | Deployed in 42s",
  "facts:",
  "- Version: 2.4.1",
  "- Tests | 128 passed",
  "rows:",
  "- [check] Build | passed",
  "- [clock] Deploy | running",
  "- Write notes | 2 files | warning",
  "chat:",
  "- user: Should we ship?",
  "- assistant: Yes, all checks pass.",
  "",
  "## Follow-up",
  "rows:",
  "- [x] Announce release",
  "- [ ] Watch dashboards",
].join("\n")

const jsonOutline = JSON.stringify(
  {
    title: "Deploy summary",
    frames: [
      {
        title: "Checks",
        tone: "success",
        status: { label: "All green", detail: "3 checks", tone: "success" },
        facts: [
          { label: "Build", value: "passed" },
          { label: "Tests", value: "128" },
        ],
        rows: [
          { label: "Build", icon: "check", state: "passed" },
          { label: "Deploy", detail: "us-east", icon: "terminal", state: "running" },
        ],
        chat: [
          { role: "user", text: "Ship it?" },
          { role: "assistant", text: "Yes." },
        ],
      },
    ],
  },
  null,
  2,
)

describe("generative UI parser", () => {
  test("parses a markdown-ish outline", () => {
    expect(parseGenerativeUi(markdownOutline)).toEqual({
      ok: true,
      outline: {
        title: "Release status",
        description: "Checks for version 2.4.1",
        frames: [
          {
            children: [
              { type: "status", status: { label: "Deployed in 42s", tone: "success" } },
              {
                type: "facts",
                facts: [
                  { label: "Version", value: "2.4.1" },
                  { label: "Tests", value: "128 passed" },
                ],
              },
              {
                type: "rows",
                rows: [
                  { label: "Build", icon: "check", tone: "success" },
                  { label: "Deploy", icon: "clock", tone: "info" },
                  { label: "Write notes", detail: "2 files", tone: "warning" },
                ],
              },
              {
                type: "chat",
                messages: [
                  { role: "user", text: "Should we ship?" },
                  { role: "assistant", text: "Yes, all checks pass." },
                ],
              },
            ],
          },
          {
            title: "Follow-up",
            children: [
              {
                type: "rows",
                rows: [
                  { label: "Announce release", icon: "check", tone: "success" },
                  { label: "Watch dashboards", tone: "warning" },
                ],
              },
            ],
          },
        ],
      },
    })
  })

  test("parses a JSON outline", () => {
    expect(parseGenerativeUi(jsonOutline)).toMatchSnapshot()
  })

  test("keeps streaming markdown-ish partials usable", () => {
    const partial = ["title: Deploy", "status: running | Uploading", "rows:", "- [clock] Upload | running"].join("\n")

    expect(parseGenerativeUi(partial, { streaming: true })).toMatchObject({
      ok: true,
      outline: {
        title: "Deploy",
        frames: [
          {
            children: [
              { type: "status", status: { label: "Uploading", tone: "info" } },
              { type: "rows", rows: [{ label: "Upload", icon: "clock", tone: "info" }] },
            ],
          },
        ],
      },
    })
  })

  test("repairs a streaming JSON outline", () => {
    const partial = '{"title":"Deploy","facts":[{"label":"Build","value":"passed"},'

    expect(parseGenerativeUi(partial, { streaming: true })).toEqual({
      ok: true,
      outline: {
        title: "Deploy",
        frames: [
          {
            children: [{ type: "facts", facts: [{ label: "Build", value: "passed" }] }],
          },
        ],
      },
    })
  })

  test("falls back with an error for incomplete non-streaming JSON and plain prose", () => {
    expect(parseGenerativeUi('{"title":"Deploy",')).toMatchObject({ ok: false, pending: false })
    expect(parseGenerativeUi("just some prose")).toMatchObject({ ok: false, pending: false })
    expect(parseGenerativeUi("")).toMatchObject({ ok: false, pending: false })
    expect(parseGenerativeUi("", { streaming: true })).toMatchObject({ ok: false, pending: true })
  })

  test("sanitizes control characters, invalid tones, roles, icons and oversized values", () => {
    const parsed = parseGenerativeUi(
      JSON.stringify({
        title: "  A\u0000 title  ",
        facts: [{ label: "K", value: "v".repeat(1000) }],
        rows: [
          { label: "Run", icon: "<script>", state: "bogus" },
          { label: "Build", icon: "check", state: "passed" },
        ],
        chat: [{ role: "root", content: "hello\u0007world" }],
      }),
    )

    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const children = parsed.outline.frames[0]!.children

    expect(parsed.outline.title).toBe("A title")
    expect(children[0]).toMatchObject({ type: "facts" })
    if (children[0]?.type === "facts") expect(children[0].facts[0]!.value.length).toBeLessThanOrEqual(401)
    expect(children[1]).toEqual({
      type: "rows",
      rows: [
        { label: "Run" },
        { label: "Build", icon: "check", tone: "success" },
      ],
    })
    expect(children[2]).toEqual({
      type: "chat",
      messages: [{ role: "assistant", text: "helloworld" }],
    })
  })
})
