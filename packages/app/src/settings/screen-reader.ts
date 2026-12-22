export type ScreenReaderMode = "auto" | "on" | "off"

export type ChatStatus =
  | "idle"
  | "thinking"
  | "streaming"
  | "working"
  | "waitingApproval"
  | "waitingAnswer"
  | "stopped"
  | "error"

export const CHAT_CUE_KEYS = {
  thinking: "a11y.chat.thinking",
  streaming: "a11y.chat.streaming",
  working: "a11y.chat.working",
  waitingApproval: "a11y.chat.waitingApproval",
  waitingAnswer: "a11y.chat.waitingAnswer",
  stopped: "a11y.chat.stopped",
  error: "a11y.chat.error",
} as const

export type ChatCueKey = (typeof CHAT_CUE_KEYS)[keyof typeof CHAT_CUE_KEYS] | "a11y.chat.ready"

/** Auto mode follows OS accessibility signals; there is no reliable browser screen-reader API. */
export function detectScreenReader(): boolean {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- probing for a browser global
  if (typeof window !== "object" || typeof window.matchMedia !== "function") return false

  return (
    window.matchMedia("(prefers-contrast: more)").matches ||
    window.matchMedia("(forced-colors: active)").matches ||
    /NVDA|JAWS|VoiceOver|ORCA/i.test(window.navigator?.userAgent ?? "")
  )
}

export function resolveScreenReader(mode: ScreenReaderMode, detected = detectScreenReader()) {
  if (mode === "on") return true

  if (mode === "off") return false

  return detected
}

export function chatCue(previous: ChatStatus | undefined, next: ChatStatus): ChatCueKey | undefined {
  if (previous === next) return undefined

  if (next === "idle") return previous && previous !== "idle" ? "a11y.chat.ready" : undefined

  return CHAT_CUE_KEYS[next]
}

export type AnnouncementPriority = "polite" | "assertive"

export type Announcement = {
  readonly text: string
  readonly priority: AnnouncementPriority
  readonly id: number
}

export function createAnnouncer() {
  let current: Announcement | undefined
  const listeners = new Set<(announcement: Announcement) => void>()

  return {
    current: () => current,
    announce(text: string, priority: AnnouncementPriority = "polite") {
      if (!text) return
      current = { text, priority, id: (current?.id ?? 0) + 1 }
      listeners.forEach((listener) => listener(current!))
    },
    subscribe(listener: (announcement: Announcement) => void) {
      listeners.add(listener)

      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export const announcer = createAnnouncer()
