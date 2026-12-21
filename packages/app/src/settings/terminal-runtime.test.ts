import { describe, expect, test } from "bun:test"
import {
  initialTerminalLeaderState,
  parseLeaderKey,
  terminalOptionAsMeta,
  terminalPaneFor,
  terminalShellEnv,
  transitionTerminalLeader,
} from "./terminal-runtime"

function key(overrides: Partial<KeyboardEvent> & { key: string }): KeyboardEvent {
  return {
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    shiftKey: false,
    isComposing: false,
    ...overrides,
  } as KeyboardEvent
}

describe("terminal runtime settings", () => {
  test("parses leader bindings", () => {
    expect(parseLeaderKey("ctrl+b")).toEqual({ key: "b", ctrl: true, alt: false, meta: false, shift: false })
    expect(parseLeaderKey("Cmd+Shift+K")).toEqual({ key: "k", ctrl: false, alt: false, meta: true, shift: true })
    expect(parseLeaderKey("option+space")).toEqual({ key: "space", ctrl: false, alt: true, meta: false, shift: false })
    expect(parseLeaderKey("ctrl+")).toBeUndefined()
    expect(parseLeaderKey("hyper+b")).toBeUndefined()
  })

  test("leader arms, runs an action, and disarms on other keys", () => {
    const armed = transitionTerminalLeader(initialTerminalLeaderState, key({ key: "b", ctrlKey: true }), "ctrl+b")
    expect(armed).toEqual({ state: { armed: true }, consume: true })

    const action = transitionTerminalLeader(armed.state, key({ key: "w" }), "ctrl+b")
    expect(action).toEqual({ state: initialTerminalLeaderState, consume: true, action: "close" })

    const other = transitionTerminalLeader(armed.state, key({ key: "a" }), "ctrl+b")
    expect(other).toEqual({ state: initialTerminalLeaderState, consume: false })

    expect(transitionTerminalLeader(armed.state, key({ key: "Escape" }), "ctrl+b")).toEqual({
      state: initialTerminalLeaderState,
      consume: true,
    })
  })

  test("option as meta prefixes printable option keys only", () => {
    expect(terminalOptionAsMeta(key({ key: "a", altKey: true }), true)).toBe("\x1ba")
    expect(terminalOptionAsMeta(key({ key: "a", altKey: true }), false)).toBeUndefined()
    expect(terminalOptionAsMeta(key({ key: "a", altKey: true, ctrlKey: true }), true)).toBeUndefined()
    expect(terminalOptionAsMeta(key({ key: "ArrowLeft", altKey: true }), true)).toBeUndefined()
    expect(terminalOptionAsMeta(key({ key: "a", altKey: true, isComposing: true }), true)).toBeUndefined()
  })

  test("maps placement to a pane and marking to startup env", () => {
    expect(terminalPaneFor("bottom")).toBe("bottom")
    expect(terminalPaneFor("side")).toBe("side")
    expect(terminalShellEnv("powershell")).toEqual({
      CODER_RUPEE_SHELL_MARKING: "powershell",
      CODER_RUPEE_SHELL_INTEGRATION: "powershell",
    })
  })
})
