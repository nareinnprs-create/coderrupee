import { describe, expect, test } from "bun:test"
import { Duration } from "effect"
import { decide, defaults, parseTTL } from "@/session/warming"
// Decision logic ported from upstream opencode warming plugin (df54d0cddf).
// "auto" pings at 90% of the cache ttl, or every 4 minutes when unknown; the
// interval must be positive and shorter than the warming duration.

describe("parseTTL", () => {
  test("parses each unit", () => {
    expect(parseTTL("500ms")).toEqual(Duration.millis(500))
    expect(parseTTL("5m")).toEqual(Duration.minutes(5))
    expect(parseTTL("1h")).toEqual(Duration.hours(1))
    expect(parseTTL("2d")).toEqual(Duration.days(2))
  })

  test("rejects malformed values", () => {
    expect(parseTTL(undefined)).toBeUndefined()
    expect(parseTTL("")).toBeUndefined()
    expect(parseTTL("5x")).toBeUndefined()
    expect(parseTTL("m")).toBeUndefined()
  })
})

describe("decide", () => {
  test("off when unset or false", () => {
    expect(decide(undefined)._tag).toBe("Off")
    expect(decide(false)._tag).toBe("Off")
  })

  test("true applies defaults: auto interval falls back to 4 minutes, ttl to 5", () => {
    const d = decide(true)
    expect(d._tag).toBe("Warm")
    if (d._tag !== "Warm") return
    expect(d.settings.interval).toEqual(defaults.interval === "auto" ? Duration.minutes(4) : defaults.interval)
    expect(d.settings.duration).toEqual(Duration.minutes(30))
    expect(d.settings.ttl).toEqual(Duration.minutes(5))
    expect(d.settings.prompt).toBe(defaults.prompt)
  })

  test("auto uses 90% of the cache ttl when known", () => {
    const d = decide(true, "10m")
    expect(d._tag).toBe("Warm")
    if (d._tag !== "Warm") return
    expect(d.settings.interval).toEqual(Duration.times(Duration.minutes(10), 0.9))
    expect(d.settings.ttl).toEqual(Duration.minutes(10))
  })

  test("auto with a cache that outlives the window needs no ping", () => {
    // 1h ttl -> 54m interval >= 30m default duration
    expect(decide(true, "1h")._tag).toBe("CacheOutlivesWindow")
    expect(decide({ duration: Duration.hours(1) }, "1h")._tag).not.toBe("CacheOutlivesWindow")
  })

  test("explicit interval is honored and implies at least its own ttl", () => {
    const d = decide({ interval: Duration.minutes(2) })
    expect(d._tag).toBe("Warm")
    if (d._tag !== "Warm") return
    expect(d.settings.interval).toEqual(Duration.minutes(2))
    expect(d.settings.ttl).toEqual(Duration.max(Duration.minutes(5), Duration.minutes(2)))
  })

  test("explicit interval longer than the duration is invalid", () => {
    const d = decide({ interval: Duration.minutes(45) })
    expect(d._tag).toBe("InvalidInterval")
    if (d._tag !== "InvalidInterval") return
    expect(d.interval).toEqual(Duration.minutes(45))
    expect(d.duration).toEqual(Duration.minutes(30))
  })

  test("non-positive interval is invalid", () => {
    expect(decide({ interval: Duration.zero })._tag).toBe("InvalidInterval")
  })

  test("config overrides merge over defaults", () => {
    const d = decide({ prompt: "stay warm", duration: Duration.minutes(10) })
    expect(d._tag).toBe("Warm")
    if (d._tag !== "Warm") return
    expect(d.settings.prompt).toBe("stay warm")
    expect(d.settings.duration).toEqual(Duration.minutes(10))
    expect(d.settings.interval).toEqual(Duration.minutes(4))
  })
})
