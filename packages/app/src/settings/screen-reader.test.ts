import { describe, expect, test } from "bun:test"
import { chatCue, createAnnouncer, resolveScreenReader } from "./screen-reader"

describe("screen reader setting", () => {
  test("honors explicit on/off and follows detection only in auto", () => {
    expect(resolveScreenReader("on", false)).toBe(true)
    expect(resolveScreenReader("off", true)).toBe(false)
    expect(resolveScreenReader("auto", true)).toBe(true)
    expect(resolveScreenReader("auto", false)).toBe(false)
  })
})

describe("chat status cues", () => {
  test("announces transitions once and stays quiet for repeats", () => {
    expect(chatCue(undefined, "idle")).toBeUndefined()
    expect(chatCue("idle", "thinking")).toBe("a11y.chat.thinking")
    expect(chatCue("thinking", "thinking")).toBeUndefined()
    expect(chatCue("thinking", "streaming")).toBe("a11y.chat.streaming")
    expect(chatCue("streaming", "idle")).toBe("a11y.chat.ready")
    expect(chatCue("idle", "stopped")).toBe("a11y.chat.stopped")
    expect(chatCue("stopped", "idle")).toBe("a11y.chat.ready")
  })
})

describe("announcer", () => {
  test("notifies subscribers with priority and skips empty messages", () => {
    const announcer = createAnnouncer()
    const seen: string[] = []
    const stop = announcer.subscribe((announcement) => seen.push(`${announcement.priority}:${announcement.text}`))

    announcer.announce("")
    announcer.announce("Thinking")
    announcer.announce("Waiting for approval", "assertive")
    stop()
    announcer.announce("Ignored after unsubscribe")

    expect(seen).toEqual(["polite:Thinking", "assertive:Waiting for approval"])
    expect(announcer.current()?.id).toBe(3)
  })
})
