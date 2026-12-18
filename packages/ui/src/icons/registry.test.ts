import { describe, expect, test } from "bun:test"
import { isRegisteredIconName, registeredIconSymbol } from "./registry"

describe("icon registry", () => {
  test("a colon marks artwork registered at runtime", () => {
    expect(isRegisteredIconName("acme:logo")).toBe(true)
    expect(isRegisteredIconName("file")).toBe(false)
  })

  test("a registered name keeps one symbol id", () => {
    const first = registeredIconSymbol("acme:logo")

    expect(registeredIconSymbol("acme:logo")).toBe(first)
    expect(registeredIconSymbol("acme:mark")).not.toBe(first)
  })
})
