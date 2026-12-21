import { useSettings } from "@/settings/model"
import type { ShellMarking, TerminalPlacement } from "@/settings/model"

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
  const raw = value.trim().toLowerCase()
  if (!raw || raw.endsWith("+")) return undefined
  const parts = raw
    .split("+")
    .map((part) => part.trim())
    .filter(Boolean)

  if (parts.length === 0) return undefined
  const key = parts.at(-1)
  if (!key) return undefined
  if (["ctrl", "control", "alt", "option", "meta", "cmd", "command", "super", "shift"].includes(key)) return undefined

  const parsed = { key, ctrl: false, alt: false, meta: false, shift: false }

  for (const modifier of parts.slice(0, -1)) {
    if (modifier === "ctrl" || modifier === "control") parsed.ctrl = true
    else if (modifier === "alt" || modifier === "option") parsed.alt = true
    else if (modifier === "meta" || modifier === "cmd" || modifier === "command" || modifier === "super") parsed.meta = true
    else if (modifier === "shift") parsed.shift = true
    else return undefined
  }

  return parsed
}

export function matchesLeaderKey(event: Pick<KeyboardEvent, "key" | "ctrlKey" | "altKey" | "metaKey" | "shiftKey">, leader: ParsedLeaderKey) {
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

/** Advances the terminal leader prefix and maps the next key to a terminal action. */
export function transitionTerminalLeader(
  state: TerminalLeaderState,
  event: Pick<KeyboardEvent, "key" | "ctrlKey" | "altKey" | "metaKey" | "shiftKey" | "isComposing">,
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

/** Option as Meta sends an ESC prefix before a printable Option+key character. */
export function terminalOptionAsMeta(event: Pick<KeyboardEvent, "key" | "altKey" | "ctrlKey" | "metaKey" | "isComposing">, enabled: boolean) {
  if (!enabled || event.isComposing || !event.altKey || event.ctrlKey || event.metaKey) return undefined
  if (event.key.length !== 1) return undefined

  return `\x1b${event.key}`
}

/** Environment passed to a new terminal so shell startup can advertise the chosen marking syntax. */
export function terminalShellEnv(marking: ShellMarking): Record<string, string> {
  return {
    CODER_RUPEE_SHELL_MARKING: marking,
    CODER_RUPEE_SHELL_INTEGRATION: marking,
  }
}

/** The pane a new terminal tab opens in. */
export function terminalPaneFor(placement: TerminalPlacement) {
  return placement === "bottom" ? ("bottom" as const) : ("side" as const)
}

/** Reactive app terminal settings for the legacy terminal stack. */
export function useTerminalRuntimeSettings() {
  const settings = useSettings()

  return {
    placement: settings.general.terminalPlacement,
    shellMarking: settings.general.shellMarking,
    optionAsMeta: settings.general.optionAsMeta,
    leaderKey: settings.general.terminalLeaderKey,
  }
}
