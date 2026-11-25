import { describe, expect, test } from "bun:test"
import { FlagRemote } from "@coderrupee/core/flag/remote"

describe("flag precedence", () => {
  test("local override beats remote", () => {
    const flag = FlagRemote.resolve({ remote: { preview: false }, local: { preview: true } })
    expect(flag("preview")).toBe(true)
  })

  test("remote beats the default", () => {
    const flag = FlagRemote.resolve({ remote: { preview: true } })
    expect(flag("preview")).toBe(true)
  })

  test("an unknown flag is off when offline", () => {
    const flag = FlagRemote.resolve({})
    expect(flag("preview")).toBe(false)
    expect(flag("anything-else")).toBe(false)
  })

  test("local override can turn a remote flag off", () => {
    const flag = FlagRemote.resolve({ remote: { preview: true }, local: { preview: false } })
    expect(flag("preview")).toBe(false)
  })
})
