import { describe, expect, test } from "bun:test"
import {
  GENERATIVE_UI_LIMITS,
  GENERATIVE_UI_PART_NAMES,
  isYou,
  outlineText,
  parseGenerativeUi,
  parsePart,
  toneOf,
  type GenerativeUiNode,
} from "./generative-ui-outline"

const workflow = [
  "row",
  "  box Before",
  "    text One grammar per fence",
  "  arrow",
  "  box After",
  "    text One outline",
].join("\n")

const chat = [
  "screen Desktop",
  "  say Alex {voice}: filter Lumen to Hex",
  "  say build {claude-opus-5-5}: Filtered. #96 waits on a pick.",
  "    tools harbor, lumen",
  "  say you: Looks good",
  "  toggle {on} Skip a closed laptop's mic",
].join("\n")

const facts = [
  "box Status",
  "  item {done} Parser · landed",
  "  item {risk} Views · on a branch",
  "  kv Status: {proposal} Nothing built · yet",
  "  kv Owner: #108",
  "  chips voice, spoken, agent",
  "  rule",
  "  button {primary} Ship",
  "  button Hold",
  "  field Message",
].join("\n")

function nodeNames(nodes: readonly GenerativeUiNode[]): string[] {
  return nodes.flatMap((node) => [node.part.name, ...nodeNames(node.kids)])
}

describe("generative UI parser", () => {
  test("parses the row, box and arrow layout", () => {
    const parsed = parseGenerativeUi(workflow)
    expect(parsed).toEqual({
      ok: true,
      outline: {
        nodes: [
          {
            part: { name: "row", key: "", text: "", detail: "" },
            line: 1,
            indent: 0,
            kids: [
              {
                part: { name: "box", key: "", text: "Before", detail: "" },
                line: 2,
                indent: 2,
                kids: [{ part: { name: "text", key: "", text: "One grammar per fence", detail: "" }, line: 3, indent: 4, kids: [] }],
              },
              { part: { name: "arrow", key: "", text: "", detail: "" }, line: 4, indent: 2, kids: [] },
              {
                part: { name: "box", key: "", text: "After", detail: "" },
                line: 5,
                indent: 2,
                kids: [{ part: { name: "text", key: "", text: "One outline", detail: "" }, line: 6, indent: 4, kids: [] }],
              },
            ],
          },
        ],
      },
    })
  })

  test("parses chat lines, speakers, how, tools and toggles", () => {
    const parsed = parseGenerativeUi(chat)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const screen = parsed.outline.nodes[0]
    expect(screen.part).toEqual({ name: "screen", key: "", text: "Desktop", detail: "" })
    expect(nodeNames(screen.kids)).toEqual(["say", "say", "tools", "say", "toggle"])
    expect(screen.kids[0].part).toEqual({ name: "say", tone: "voice", key: "Alex", text: "filter Lumen to Hex", detail: "" })
    expect(screen.kids[1].part).toEqual({
      name: "say",
      tone: "claude-opus-5-5",
      key: "build",
      text: "Filtered. #96 waits on a pick.",
      detail: "",
    })
    expect(screen.kids[1].kids[0].part).toEqual({ name: "tools", key: "", text: "harbor, lumen", detail: "" })
    expect(screen.kids[2].part).toMatchObject({ name: "say", key: "you", text: "Looks good" })
    expect(screen.kids[3].part).toMatchObject({ name: "toggle", tone: "on", text: "Skip a closed laptop's mic" })
    expect(isYou("Kit")).toBe(true)
    expect(isYou("build")).toBe(false)
  })

  test("parses items, kv facts, chips, rules, buttons and fields", () => {
    const parsed = parseGenerativeUi(facts)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const kids = parsed.outline.nodes[0].kids
    expect(kids[0].part).toEqual({ name: "item", tone: "done", key: "", text: "Parser", detail: "landed" })
    expect(kids[1].part).toEqual({ name: "item", tone: "risk", key: "", text: "Views", detail: "on a branch" })
    expect(kids[2].part).toEqual({ name: "kv", tone: "proposal", key: "Status", text: "Nothing built", detail: "yet" })
    expect(kids[3].part).toEqual({ name: "kv", key: "Owner", text: "#108", detail: "" })
    expect(kids[4].part).toEqual({ name: "chips", key: "", text: "voice, spoken, agent", detail: "" })
    expect(kids[5].part.name).toBe("rule")
    expect(kids[6].part).toEqual({ name: "button", tone: "primary", key: "", text: "Ship", detail: "" })
    expect(kids[7].part).toEqual({ name: "button", key: "", text: "Hold", detail: "" })
    expect(kids[8].part).toEqual({ name: "field", key: "", text: "Message", detail: "" })
  })

  test("matches the reference tone words and prefix rules", () => {
    expect(toneOf("on")).toBe("done")
    expect(toneOf("one")).toBe("quiet")
    expect(toneOf("fixed")).toBe("done")
    expect(toneOf("fixes")).toBe("quiet")
    expect(toneOf("bugs")).toBe("risk")
    expect(toneOf("in progress")).toBe("working")
    expect(toneOf("proposed")).toBe("proposal")
    expect(toneOf("recommended")).toBe("accent")
    expect(toneOf("unknown")).toBe("quiet")
    expect(toneOf(undefined)).toBe("quiet")
  })

  test("handles malformed parts without throwing", () => {
    expect(parsePart("kv MissingColon")).toMatchObject({ name: "kv", key: "MissingColon", text: "" })
    expect(parsePart("say Kit:")).toMatchObject({ name: "say", key: "Kit", text: "" })
    expect(parsePart("say Kit")).toMatchObject({ name: "say", key: "", text: "Kit" })
    expect(parsePart("text {unclosed")).toMatchObject({ name: "text", text: "{unclosed" })
    expect(parsePart(`text {${"x".repeat(33)}} too long`)).toMatchObject({ name: "text", text: `{${"x".repeat(33)}} too long` })
    expect(parsePart("text {bad{word} value")).toMatchObject({ name: "text", text: "{bad{word} value" })
    expect(parsePart("text a · b · c")).toMatchObject({ text: "a", detail: "b · c" })
  })

  test("keeps unknown parts and missing words as quiet nodes instead of failing", () => {
    const parsed = parseGenerativeUi("buton Save\ncard\n  text nested")
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(nodeNames(parsed.outline.nodes)).toEqual(["buton", "card", "text"])
    expect(parsed.outline.nodes[0].part).toMatchObject({ name: "buton", text: "Save" })
    expect(parseGenerativeUi("not a known part")).toMatchObject({ ok: true })
  })

  test("streaming holds back the unfinished last line until its newline arrives", () => {
    const partial = "box Status\n  item {done} Parser"
    const held = parseGenerativeUi(partial, { streaming: true })
    expect(held.ok).toBe(true)
    if (!held.ok) return
    expect(nodeNames(held.outline.nodes)).toEqual(["box"])
    expect(held.outline.nodes[0].kids).toEqual([])

    const complete = parseGenerativeUi(`${partial}\n`, { streaming: true })
    expect(complete.ok).toBe(true)
    if (!complete.ok) return
    expect(nodeNames(complete.outline.nodes)).toEqual(["box", "item"])
    expect(complete.outline.nodes[0].kids[0].part).toMatchObject({ text: "Parser", tone: "done" })
  })

  test("empty outlines fail so callers can keep the code block", () => {
    expect(parseGenerativeUi("")).toMatchObject({ ok: false, pending: false })
    expect(parseGenerativeUi("   \n\t\n")).toMatchObject({ ok: false, pending: false })
    expect(parseGenerativeUi("", { streaming: true })).toMatchObject({ ok: false, pending: true })
    expect(parseGenerativeUi("box", { streaming: true })).toMatchObject({ ok: false, pending: true })
  })

  test("sanitizes control characters, caps line length and bounds lines and frame depth", () => {
    const parsed = parseGenerativeUi(`text hello\u0000\u0007world\ntext ${"x".repeat(GENERATIVE_UI_LIMITS.lineChars + 50)}`)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.outline.nodes[0].part.text).toBe("helloworld")
    expect(parsed.outline.nodes[1].part.text.length).toBe(GENERATIVE_UI_LIMITS.lineChars - 5)

    const many = Array.from({ length: GENERATIVE_UI_LIMITS.lines + 25 }, (_, index) => `text line ${index}`).join("\n")
    const capped = parseGenerativeUi(many)
    expect(capped.ok).toBe(true)
    if (!capped.ok) return
    expect(capped.outline.nodes).toHaveLength(GENERATIVE_UI_LIMITS.lines)

    const deep = ["box 1", "  box 2", "    box 3", "      box 4", "        box 5", "          text hidden"].join("\n")
    const limited = parseGenerativeUi(deep)
    expect(limited.ok).toBe(true)
    if (!limited.ok) return
    expect(nodeNames(limited.outline.nodes)).toEqual(["box", "box", "box", "box"])
    expect(outlineText(limited.outline.nodes)).toBe("1\n  2\n    3\n      4")
  })

  test("every catalog part name is accepted", () => {
    for (const name of GENERATIVE_UI_PART_NAMES) {
      const source = name === "kv" ? "kv Key: value" : name === "say" ? "say Kit: hi" : name === "toggle" ? "toggle {on} On" : `${name} words`
      expect(parseGenerativeUi(source)).toMatchObject({ ok: true })
    }
  })

  test("matches the workflow snapshot", () => {
    expect(parseGenerativeUi([workflow, "", chat, "", facts].join("\n"))).toMatchSnapshot()
  })
})
