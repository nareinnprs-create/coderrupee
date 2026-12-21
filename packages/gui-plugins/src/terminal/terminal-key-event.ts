export function terminalKeyInput(event: KeyboardEvent) {
  if (!event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return undefined

  if (event.key.toLowerCase() !== "backspace") return undefined

  return "\x15"
}

/** Option as Meta sends an ESC prefix before a printable Option+key character. */
export function terminalOptionAsMeta(event: KeyboardEvent, enabled: boolean) {
  if (!enabled || event.isComposing || !event.altKey || event.ctrlKey || event.metaKey) return undefined

  if (event.key.length !== 1) return undefined

  return `\x1b${event.key}`
}

export type TerminalLeaderAction = "new" | "close" | "toggle" | "next" | "previous"

export type TerminalLeaderState = { readonly armed: boolean }

export const initialTerminalLeaderState: TerminalLeaderState = Object.freeze({ armed: false })

export type ParsedLeaderKey = {
  readonly key: string
  readonly ctrl: boolean
  readonly alt: boolean
  readonly meta: boolean
  readonly shift: boolean
}

/** Parses a leader binding such as `ctrl+b` or `cmd+shift+k`; invalid bindings return undefined. */
export function parseLeaderKey(value: string): ParsedLeaderKey | undefined {
  const parts = value
    .toLowerCase()
    .split("+")
    .map((part) => part.trim())
    .filter(Boolean)

  if (parts.length === 0) return undefined
  const key = parts.at(-1)

  if (!key) return undefined
  const modifiers = parts.slice(0, -1)
  const parsed = { key, ctrl: false, alt: false, meta: false, shift: false }

  for (const modifier of modifiers) {
    if (modifier === "ctrl" || modifier === "control") parsed.ctrl = true
    else if (modifier === "alt" || modifier === "option") parsed.alt = true
    else if (modifier === "meta" || modifier === "cmd" || modifier === "command" || modifier === "super") parsed.meta = true
    else if (modifier === "shift") parsed.shift = true
    else return undefined
  }

  return parsed
}

export function matchesLeaderKey(event: KeyboardEvent, leader: ParsedLeaderKey) {
  return (
    event.key.toLowerCase() === leader.key &&
    event.ctrlKey === leader.ctrl &&
    event.altKey === leader.alt &&
    event.metaKey === leader.meta &&
    event.shiftKey === leader.shift
  )
}

const LEADER_ACTIONS: Readonly<Record<string, TerminalLeaderAction>> = {
  n: "new",
  c: "new",
  w: "close",
  x: "close",
  t: "toggle",
  "]": "next",
  "[": "previous",
}

/**
 * Advances the terminal leader prefix. The leader key arms the prefix and is consumed; the next key is mapped to a
 * terminal action (`n`/`c` new, `w`/`x` close, `t` toggle, `]`/`[` next/previous) and consumed, Escape cancels, and
 * any other key disarms and goes to the shell.
 */
export function transitionTerminalLeader(
  state: TerminalLeaderState,
  event: KeyboardEvent,
  leaderKey: string,
): { readonly state: TerminalLeaderState; readonly consume: boolean; readonly action?: TerminalLeaderAction } {
  if (event.isComposing) return { state, consume: false }
  const leader = parseLeaderKey(leaderKey)

  if (!leader) return { state: { armed: false }, consume: false }

  if (!state.armed) {
    if (matchesLeaderKey(event, leader)) return { state: { armed: true }, consume: true }

    return { state, consume: false }
  }

  if (event.key === "Escape") return { state: initialTerminalLeaderState, consume: true }
  if (event.ctrlKey || event.altKey || event.metaKey) return { state: initialTerminalLeaderState, consume: false }
  const action = LEADER_ACTIONS[event.key.toLowerCase()]

  if (action) return { state: initialTerminalLeaderState, consume: true, action }

  return { state: initialTerminalLeaderState, consume: false }
}

// ghostty-web sends the raw character to the PTY for Command chords, so consume them here.
// Returning true makes ghostty-web preventDefault, so physical KeyV/KeyC are left alone
// (whatever character the layout gives them, e.g. RTL) so native paste and copy still run.
export function consumeTerminalMetaKey(
  event: KeyboardEvent,
  options?: {
    copy?: () => boolean
    paste?: () => void
  },
) {
  if (!event.metaKey || event.ctrlKey || event.altKey) return false

  if (event.code === "KeyV" || (event.code === "KeyC" && !event.shiftKey)) return false

  const key = event.key.toLowerCase()

  if (key === "v") {
    options?.paste?.()

    return true
  }

  if (key === "c" && !event.shiftKey && options?.copy?.()) return true

  return event.key.length === 1
}

/**
 * Where a click on a terminal link goes: nowhere without Ctrl, Cmd or Shift; a web link to the app's links (such as
 * the browser pane); a workspace file only to an app viewer. Never interpret terminal output as an OS command.
 */
export function terminalLinkTarget(
  event: Pick<MouseEvent, "shiftKey" | "ctrlKey" | "metaKey" | "altKey" | "button">,
  text: string | undefined,
) {
  if ((!event.shiftKey && !event.ctrlKey && !event.metaKey) || event.altKey || event.button !== 0 || !text) return undefined

  if (text.length > 4096 || text.trim() !== text || /[\\\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(text) || !URL.canParse(text)) return "blocked"
  const url = new URL(text)

  if (url.username || url.password) return "blocked"

  if (/^https?:\/\//i.test(text)) return event.shiftKey ? "system" : "app"

  if (url.protocol === "mailto:") return "system"

  if (url.protocol === "file:" && /^file:\/\/\/(?!\/)/i.test(text) && !url.host && !/%(?:2f|5c)/i.test(url.pathname)) return "file"

  return "blocked"
}
