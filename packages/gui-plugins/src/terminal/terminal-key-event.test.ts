import { describe, expect, test } from "bun:test"
import {
  consumeTerminalMetaKey,
  initialTerminalLeaderState,
  parseLeaderKey,
  terminalKeyInput,
  terminalLinkTarget,
  terminalOptionAsMeta,
  transitionTerminalLeader,
} from "./terminal-key-event"

function keyEvent(init: KeyboardEventInit) {
  return new KeyboardEvent("keydown", { cancelable: true, ...init })
}

describe("terminalKeyEvent", () => {
  test("maps unmodified Command+Backspace to line kill", () => {
    expect(terminalKeyInput(keyEvent({ key: "Backspace", code: "Backspace", metaKey: true }))).toBe("\x15")
    expect(
      terminalKeyInput(keyEvent({ key: "Backspace", code: "Backspace", metaKey: true, shiftKey: true })),
    ).toBeUndefined()
  })

  test("consumes printable Command chords but leaves physical paste and copy to ghostty-web", () => {
    expect(consumeTerminalMetaKey(keyEvent({ key: "k", code: "KeyK", metaKey: true }))).toBe(true)
    expect(consumeTerminalMetaKey(keyEvent({ key: "a", code: "KeyA", metaKey: true }))).toBe(true)
    expect(consumeTerminalMetaKey(keyEvent({ key: "v", code: "KeyV", metaKey: true }))).toBe(false)
    expect(consumeTerminalMetaKey(keyEvent({ key: "c", code: "KeyC", metaKey: true }))).toBe(false)
    expect(consumeTerminalMetaKey(keyEvent({ key: "ArrowLeft", code: "ArrowLeft", metaKey: true }))).toBe(false)
  })

  test("keeps paste and copy working on RTL and non-QWERTY layouts", () => {
    expect(consumeTerminalMetaKey(keyEvent({ key: "ر", code: "KeyV", metaKey: true }))).toBe(false)
    expect(consumeTerminalMetaKey(keyEvent({ key: "ؤ", code: "KeyC", metaKey: true }))).toBe(false)

    let pasted = 0
    expect(
      consumeTerminalMetaKey(keyEvent({ key: "v", code: "Period", metaKey: true }), {
        paste: () => void (pasted += 1),
      }),
    ).toBe(true)
    expect(pasted).toBe(1)

    expect(consumeTerminalMetaKey(keyEvent({ key: "c", code: "KeyI", metaKey: true }), { copy: () => true })).toBe(true)
  })

  test("never consumes Ctrl chords so they reach the shell", () => {
    expect(consumeTerminalMetaKey(keyEvent({ key: "c", code: "KeyC", ctrlKey: true }))).toBe(false)
    expect(consumeTerminalMetaKey(keyEvent({ key: "a", code: "KeyA", ctrlKey: true }))).toBe(false)
    expect(consumeTerminalMetaKey(keyEvent({ key: "k", code: "KeyK", ctrlKey: true, metaKey: true }))).toBe(false)
  })
})

describe("terminalOptionAsMeta", () => {
  test("sends ESC-prefixed characters only when enabled for plain Option chords", () => {
    expect(terminalOptionAsMeta(keyEvent({ key: "b", altKey: true }), true)).toBe("\x1bb")
    expect(terminalOptionAsMeta(keyEvent({ key: "b", altKey: true }), false)).toBeUndefined()
    expect(terminalOptionAsMeta(keyEvent({ key: "b", altKey: true, ctrlKey: true }), true)).toBeUndefined()
    expect(terminalOptionAsMeta(keyEvent({ key: "ArrowLeft", altKey: true }), true)).toBeUndefined()
    expect(terminalOptionAsMeta(keyEvent({ key: "b", altKey: true, isComposing: true }), true)).toBeUndefined()
  })
})

describe("terminal leader key", () => {
  test("parses leader bindings and rejects unknown modifiers", () => {
    expect(parseLeaderKey("ctrl+b")).toEqual({ key: "b", ctrl: true, alt: false, meta: false, shift: false })
    expect(parseLeaderKey("cmd+shift+k")).toEqual({ key: "k", ctrl: false, alt: false, meta: true, shift: true })
    expect(parseLeaderKey("bogus+b")).toBeUndefined()
  })

  test("arms on the leader, maps the next key and cancels on Escape", () => {
    const leader = "ctrl+b"
    const armed = transitionTerminalLeader(initialTerminalLeaderState, keyEvent({ key: "b", ctrlKey: true }), leader)

    expect(armed).toEqual({ state: { armed: true }, consume: true })
    expect(transitionTerminalLeader(armed.state, keyEvent({ key: "n" }), leader)).toEqual({
      state: initialTerminalLeaderState,
      consume: true,
      action: "new",
    })
    expect(transitionTerminalLeader(armed.state, keyEvent({ key: "w" }), leader)).toEqual({
      state: initialTerminalLeaderState,
      consume: true,
      action: "close",
    })
    expect(transitionTerminalLeader(armed.state, keyEvent({ key: "Escape" }), leader)).toEqual({
      state: initialTerminalLeaderState,
      consume: true,
    })
    expect(transitionTerminalLeader(armed.state, keyEvent({ key: "a" }), leader)).toEqual({
      state: initialTerminalLeaderState,
      consume: false,
    })
  })

  test("never arms for an invalid binding or another chord", () => {
    expect(transitionTerminalLeader(initialTerminalLeaderState, keyEvent({ key: "b", ctrlKey: true }), "bad+b")).toEqual({
      state: { armed: false },
      consume: false,
    })
    expect(transitionTerminalLeader(initialTerminalLeaderState, keyEvent({ key: "a", ctrlKey: true }), "ctrl+b")).toEqual({
      state: initialTerminalLeaderState,
      consume: false,
    })
  })
})

describe("terminalLinkTarget", () => {
  const click = { shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, button: 0 }
  const web = "https://example.com/docs"

  test("a plain click opens nothing; Ctrl or Cmd sends a web link to the app's links, anything else to the system", () => {
    expect(terminalLinkTarget(click, web)).toBeUndefined()
    expect(terminalLinkTarget({ ...click, ctrlKey: true }, web)).toBe("app")
    expect(terminalLinkTarget({ ...click, metaKey: true }, web)).toBe("app")

    for (const value of ["/tmp/report.txt", "file://server/share", "C:\\report.txt", "custom:open", "javascript:void(0)"]) expect(terminalLinkTarget({ ...click, ctrlKey: true }, value)).toBe("blocked")
    expect(terminalLinkTarget({ ...click, shiftKey: true }, "file:///repo/report.html")).toBe("file")
    expect(terminalLinkTarget({ ...click, metaKey: true }, "mailto:hello@example.com")).toBe("system")
    expect(terminalLinkTarget({ ...click, ctrlKey: true, altKey: true }, web)).toBeUndefined()
    expect(terminalLinkTarget({ ...click, ctrlKey: true, button: 1 }, web)).toBeUndefined()
    expect(terminalLinkTarget({ ...click, ctrlKey: true }, undefined)).toBeUndefined()
  })

  test("Shift keeps the system browser, as it does for links elsewhere in the app", () => {
    expect(terminalLinkTarget({ ...click, shiftKey: true }, web)).toBe("system")
    expect(terminalLinkTarget({ ...click, shiftKey: true, ctrlKey: true }, web)).toBe("system")
    expect(terminalLinkTarget({ ...click, shiftKey: true, metaKey: true }, web)).toBe("system")
  })
})
