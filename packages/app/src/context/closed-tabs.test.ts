import { describe, expect, test } from "bun:test"
import { listClosedTabs, nextTabAfterClose, pushClosedTab, removeClosedTabs, takeClosedTab } from "./closed-tabs"
import type { SessionTab, Tab } from "./tabs"

const server = "local" as SessionTab["server"]
const session = (id: string): SessionTab => ({ type: "session", server, sessionId: id })
const draft = (id: string): Tab => ({ type: "draft", draftID: id, server, directory: "/tmp" })

describe("pushClosedTab", () => {
  test("ignores draft tabs", () => {
    expect(pushClosedTab([], draft("d1"), 0)).toEqual([])
  })

  test("appends entry and copies tab and info", () => {
    const info = { title: "A", directory: "/a" }
    const stack = pushClosedTab([], session("s1"), 2, info)
    expect(stack).toEqual([{ tab: session("s1"), index: 2, info }])
    expect(stack[0]!.tab).not.toBe(stack[0]!.info)
  })

  test("replaces prior entry for the same tab instead of duplicating", () => {
    let stack = pushClosedTab([], session("s1"), 0)
    stack = pushClosedTab(stack, session("s2"), 1)
    stack = pushClosedTab(stack, session("s1"), 3)
    expect(stack.map((entry) => entry.tab.sessionId)).toEqual(["s2", "s1"])
    expect(stack.at(-1)!.index).toBe(3)
  })

  test("evicts oldest beyond the limit", () => {
    let stack: ReturnType<typeof pushClosedTab> = []
    for (let i = 0; i < 105; i++) stack = pushClosedTab(stack, session(`s${i}`), i)
    expect(stack.length).toBe(100)
    expect(stack[0]!.tab.sessionId).toBe("s5")
    expect(stack.at(-1)!.tab.sessionId).toBe("s104")
  })
})

describe("listClosedTabs", () => {
  test("returns newest first without open tabs or duplicate sessions", () => {
    const stack = [session("s1"), session("s2"), session("s1"), session("s3")].map((tab, index) => ({
      tab,
      index,
    }))
    const tabs: Tab[] = [session("s3")]
    expect(listClosedTabs(stack, tabs).map((entry) => entry.tab.sessionId)).toEqual(["s1", "s2"])
  })
})

describe("takeClosedTab", () => {
  test("pops the newest closed tab that is not open", () => {
    const stack = [session("s1"), session("s2")].map((tab, index) => ({ tab, index }))
    const result = takeClosedTab(stack, [session("s2")])
    expect(result.entry?.tab.sessionId).toBe("s1")
    expect(result.stack.length).toBe(0)
  })

  test("discards stale entries whose session is open", () => {
    const stack = [session("s1"), session("s2")].map((tab, index) => ({ tab, index }))
    const result = takeClosedTab(stack, [session("s1"), session("s2")])
    expect(result.entry).toBeUndefined()
    expect(result.stack.length).toBe(0)
  })

  test("targeted removal only takes the exact tab", () => {
    const stack = [session("s1"), session("s2"), session("s1")].map((tab, index) => ({ tab, index }))
    const result = takeClosedTab(stack, [], session("s2"))
    expect(result.entry?.tab.sessionId).toBe("s2")
    expect(result.stack.map((entry) => entry.tab.sessionId)).toEqual(["s1", "s1"])
  })

  test("targeted removal keeps the newest duplicate", () => {
    const stack = [session("s1"), session("s2"), session("s1")].map((tab, index) => ({ tab, index }))
    const result = takeClosedTab(stack, [], session("s1"))
    expect(result.entry?.index).toBe(2)
    expect(result.stack.map((entry) => entry.tab.sessionId)).toEqual(["s1", "s2"])
  })

  test("targeted removal refuses a tab that is open again", () => {
    const stack = [{ tab: session("s1"), index: 0 }]
    const result = takeClosedTab(stack, [session("s1")], session("s1"))
    expect(result.entry).toBeUndefined()
    expect(result.stack.length).toBe(1)
  })
})

describe("removeClosedTabs", () => {
  test("drops entries for the server and sessions", () => {
    const stack = [session("s1"), session("s2")].map((tab, index) => ({ tab, index }))
    expect(removeClosedTabs(stack, server, ["s1"]).map((entry) => entry.tab.sessionId)).toEqual(["s2"])
  })
})

describe("nextTabAfterClose", () => {
  test("prefers the next tab, then the previous, then null when active", () => {
    const tabs: Tab[] = [session("a"), session("b"), session("c")]
    expect(nextTabAfterClose(tabs, 1, true)).toEqual(session("c"))
    expect(nextTabAfterClose([session("a"), session("b")], 1, true)).toEqual(session("a"))
    expect(nextTabAfterClose([session("a")], 0, true)).toBeNull()
  })

  test("returns undefined when the tab was not active", () => {
    expect(nextTabAfterClose([session("a")], 0, false)).toBeUndefined()
  })
})
